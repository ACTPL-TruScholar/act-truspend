"""Combine rule signals and the anomaly model into the contract response.

risk_score = min(100, sum(signal points) + anomaly.points)
risk_level = LOW (< 30), MEDIUM (30-59), HIGH (>= 60)
"""

from __future__ import annotations

from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Final

from .features import explanation_values, extract_matrix
from .model import AnomalyResult, Explanation, GuardianModel
from .rules import EDUCATION_MCCS, evaluate_rules
from .schemas import Anomaly, AssessRequest, AssessResponse, RiskLevel, Signal, SignalCode

MEDIUM_FROM: Final = 30
HIGH_FROM: Final = 60
MAX_SCORE: Final = 100

#: Short plain-English clause and topic per signal, used to build the summary line.
#: Topics are shared with explanation features so one fact is never stated twice.
SIGNAL_PHRASES: Final[dict[SignalCode, tuple[str, str]]] = {
    SignalCode.UNKNOWN_MERCHANT: ("the payee is not in the TruSpend merchant registry", "merchant"),
    SignalCode.NON_EDUCATION_MCC: (
        "the merchant is not registered as an education business",
        "merchant",
    ),
    SignalCode.UNVERIFIED_MERCHANT: ("the merchant is not yet verified", "merchant"),
    SignalCode.CATEGORY_MISMATCH: (
        "the merchant category differs from the declared purpose",
        "category",
    ),
    SignalCode.NEW_MERCHANT_ACCOUNT: ("the merchant joined TruSpend recently", "merchant_age"),
    SignalCode.HIGH_AMOUNT_RATIO: ("the payment is a large share of the grant", "amount_grant"),
    SignalCode.HIGH_VELOCITY: ("several payments were made in the last 24 hours", "velocity"),
    SignalCode.RECENT_DECLINES: ("recent payments were declined or flagged", "history"),
    SignalCode.DRAINS_BALANCE: (
        "the payment uses most of the remaining balance",
        "amount_available",
    ),
    SignalCode.RAPID_REPEAT: (
        "the payment follows the previous one within minutes",
        "rapid_repeat",
    ),
    SignalCode.ODD_HOUR: ("the payment is made between midnight and 5 am IST", "time"),
    SignalCode.MERCHANT_SPREAD: (
        "the grant was used at many different merchants this week",
        "merchant_spread",
    ),
    SignalCode.EARLY_LARGE_SPEND: (
        "a large amount is being spent on the grant's first day",
        "amount_early",
    ),
}


def risk_level_for(score: int) -> RiskLevel:
    if score >= HIGH_FROM:
        return RiskLevel.HIGH
    if score >= MEDIUM_FROM:
        return RiskLevel.MEDIUM
    return RiskLevel.LOW


def combine_score(signals: Sequence[Signal], anomaly_points: int) -> int:
    return min(MAX_SCORE, sum(s.points for s in signals) + anomaly_points)


def _positive_context(req: AssessRequest) -> str:
    m = req.merchant
    if m.is_registered and m.verified and m.mcc in EDUCATION_MCCS:
        return "verified education merchant"
    if m.is_registered and m.verified:
        return "verified merchant"
    return "no major risk indicators"


def build_summary(
    req: AssessRequest,
    level: RiskLevel,
    signals: Sequence[Signal],
    anomaly: AnomalyResult,
    explanations: Sequence[Explanation],
) -> str:
    """One plain-English line derived from the strongest reasons.

    Reasons are the fired signals (weighted by points) plus, when the model
    finds the payment anomalous, its strongest contributor on a topic no signal
    already covers (weighted by the anomaly points). At most two reasons on
    different topics are named; any remaining signals are counted.
    """
    reasons: list[tuple[int, int, str, str]] = []  # (points, order, clause, topic)
    for order, s in enumerate(signals):
        clause, topic = SIGNAL_PHRASES[s.code]
        reasons.append((s.points, order, clause, topic))
    signal_topics = {r[3] for r in reasons}
    if anomaly.is_anomalous:
        fresh = [e for e in explanations if e.topic not in signal_topics]
        if fresh:
            reasons.append((anomaly.points, len(reasons), fresh[0].phrase, fresh[0].topic))
        elif not explanations:
            reasons.append(
                (
                    anomaly.points,
                    len(reasons),
                    "the payment pattern differs from typical grant spending",
                    "anomaly",
                )
            )
    reasons.sort(key=lambda r: (-r[0], r[1]))

    chosen: list[tuple[int, int, str, str]] = []
    for reason in reasons:
        if all(reason[3] != c[3] for c in chosen):
            chosen.append(reason)
        if len(chosen) == 2:
            break

    label = {
        RiskLevel.LOW: "Low risk",
        RiskLevel.MEDIUM: "Medium risk",
        RiskLevel.HIGH: "High risk",
    }[level]
    if not chosen:
        if level is RiskLevel.LOW:
            return f"{label}: {_positive_context(req)} and typical payment pattern."
        return f"{label}: combined indicators exceed the review threshold."

    covered = {c[3] for c in chosen}
    remaining = sum(1 for s in signals if SIGNAL_PHRASES[s.code][1] not in covered)
    text = " and ".join(c[2] for c in chosen)
    if remaining:
        text += f", plus {remaining} other signal{'s' if remaining != 1 else ''}"
    if level is RiskLevel.LOW:
        return f"{label}: {_positive_context(req)}, although {text}."
    return f"{label}: {text}."


def _assessed_at() -> str:
    now = datetime.now(UTC)
    return now.strftime("%Y-%m-%dT%H:%M:%S.") + f"{now.microsecond // 1000:03d}Z"


def assess_batch(requests: Sequence[AssessRequest], model: GuardianModel) -> list[AssessResponse]:
    """Score many requests with one model call (used by evaluation and by ``assess``)."""
    if not requests:
        return []
    results = model.analyse(extract_matrix(requests))
    responses: list[AssessResponse] = []
    for req, result in zip(requests, results, strict=True):
        signals = evaluate_rules(req)
        explanations = model.explain(explanation_values(req), result.is_anomalous)
        score = combine_score(signals, result.points)
        level = risk_level_for(score)
        responses.append(
            AssessResponse(
                txn_ref=req.txn_ref,
                risk_score=score,
                risk_level=level,
                signals=signals,
                anomaly=Anomaly(
                    score=result.score,
                    is_anomalous=result.is_anomalous,
                    points=result.points,
                    contributors=[e.contributor for e in explanations],
                ),
                summary=build_summary(req, level, signals, result, explanations),
                model_version=model.version,
                assessed_at=_assessed_at(),
            )
        )
    return responses


def assess(req: AssessRequest, model: GuardianModel) -> AssessResponse:
    return assess_batch([req], model)[0]
