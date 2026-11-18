"""Score formula, capping, risk-level bands and summary line."""

from __future__ import annotations

import pytest

from app.model import AnomalyResult, GuardianModel
from app.rules import evaluate_rules
from app.schemas import AssessRequest, RiskLevel
from app.scoring import assess, assess_batch, build_summary, combine_score, risk_level_for
from training.generate_dataset import generate_eval_set

from .helpers import UNKNOWN_MERCHANT, request


@pytest.mark.parametrize(
    ("score", "level"),
    [
        (0, RiskLevel.LOW),
        (29, RiskLevel.LOW),
        (30, RiskLevel.MEDIUM),
        (59, RiskLevel.MEDIUM),
        (60, RiskLevel.HIGH),
        (100, RiskLevel.HIGH),
    ],
)
def test_risk_level_bands(score: int, level: RiskLevel) -> None:
    assert risk_level_for(score) is level


def test_score_is_sum_of_points_plus_anomaly() -> None:
    signals = evaluate_rules(request(merchant={"registered_days": 10}, amount_paise=600_000))
    assert [s.points for s in signals] == [15, 15]
    assert combine_score(signals, 0) == 30
    assert combine_score(signals, 12) == 42
    assert combine_score([], 0) == 0
    assert combine_score([], 30) == 30


def test_score_is_capped_at_100() -> None:
    req = request(
        amount_paise=950_000,
        timestamp="2026-10-04T20:30:00.000Z",
        merchant=UNKNOWN_MERCHANT,
        grant={"days_since_activation": 0},
        history={
            "txn_count_24h": 3,
            "txn_count_7d": 5,
            "distinct_merchants_7d": 4,
            "minutes_since_last_txn": 2,
            "rejected_or_flagged_7d": 2,
        },
    )
    signals = evaluate_rules(req)
    assert sum(s.points for s in signals) == 121
    assert combine_score(signals, 0) == 100
    assert combine_score(signals, 30) == 100


def test_service_score_matches_formula_on_synthetic_mix(model: GuardianModel) -> None:
    examples = generate_eval_set()[::7]
    responses = assess_batch([AssessRequest.model_validate(e.request) for e in examples], model)
    levels = set()
    for r in responses:
        expected = min(100, sum(s.points for s in r.signals) + r.anomaly.points)
        assert r.risk_score == expected
        assert r.risk_level is risk_level_for(expected)
        assert 0 <= r.anomaly.points <= 30
        assert 0.0 <= r.anomaly.score <= 1.0
        assert r.anomaly.points == 0 or r.anomaly.is_anomalous
        assert len(r.anomaly.contributors) <= 3
        levels.add(r.risk_level)
    assert levels == {RiskLevel.LOW, RiskLevel.MEDIUM, RiskLevel.HIGH}


def _quiet() -> AnomalyResult:
    return AnomalyResult(raw=0.4, score=0.2, is_anomalous=False, points=0)


def test_summary_for_clean_transaction() -> None:
    req = request()
    assert build_summary(req, RiskLevel.LOW, [], _quiet(), []) == (
        "Low risk: verified education merchant and typical payment pattern."
    )


def test_summary_names_top_reasons_and_counts_the_rest() -> None:
    req = request(
        amount_paise=950_000,
        merchant=UNKNOWN_MERCHANT,
        history={"txn_count_24h": 3, "txn_count_7d": 3},
    )
    signals = evaluate_rules(req)
    text = build_summary(req, RiskLevel.HIGH, signals, _quiet(), [])
    assert text == (
        "High risk: the payee is not in the TruSpend merchant registry and the payment is a "
        "large share of the grant, plus 2 other signals."
    )


def test_summary_for_low_risk_with_a_minor_signal() -> None:
    req = request(timestamp="2026-10-04T20:30:00.000Z")
    signals = evaluate_rules(req)
    assert build_summary(req, RiskLevel.LOW, signals, _quiet(), []) == (
        "Low risk: verified education merchant, although the payment is made between midnight "
        "and 5 am IST."
    )


def test_assess_returns_contract_response(model: GuardianModel) -> None:
    response = assess(request(), model)
    assert response.txn_ref == "TXN-4H8W2K1P"
    assert response.model_version == model.version
