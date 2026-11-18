"""Feature extraction shared by training and inference.

Two views of a transaction are produced from the same request object:

* ``extract_features`` -> the numeric vector fed to the Isolation Forest.
* ``explanation_values`` -> the same information in natural units (rupees,
  hours, days, minutes) used to explain which features are out of the range
  seen in training.

Only transaction-level fields from the contract are used; no personal data.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from typing import Final

import numpy as np

from .schemas import AssessRequest
from .util import format_hour, format_rupees, group_indian, ist_decimal_hour

#: "No earlier transaction" is encoded as one week, and longer gaps are capped there.
MINUTES_CAP: Final = 10_080.0
#: Ratios are capped so absurd inputs cannot produce huge feature values.
RATIO_CAP: Final = 10.0


@dataclass(frozen=True)
class FeatureDef:
    name: str
    description: str


FEATURES: Final[tuple[FeatureDef, ...]] = (
    FeatureDef("log_amount_rupees", "log(1 + amount in rupees)"),
    FeatureDef("amount_to_grant_ratio", "amount / grant.total_paise (capped at 10)"),
    FeatureDef(
        "amount_to_available_ratio",
        "amount / grant.available_paise (capped at 10; 10 if nothing is available)",
    ),
    FeatureDef("hour_sin", "sin(2*pi*h/24) where h is the IST time of day in decimal hours"),
    FeatureDef("hour_cos", "cos(2*pi*h/24) where h is the IST time of day in decimal hours"),
    FeatureDef("txn_count_24h", "history.txn_count_24h"),
    FeatureDef("txn_count_7d", "history.txn_count_7d"),
    FeatureDef("distinct_merchants_7d", "history.distinct_merchants_7d"),
    FeatureDef("merchant_verified", "1 if merchant.verified else 0"),
    FeatureDef(
        "log_merchant_age_days", "log(1 + merchant.registered_days); 0 for an unregistered payee"
    ),
    FeatureDef(
        "category_mismatch", "1 if merchant.category is known and differs from declared_category"
    ),
    FeatureDef("new_merchant_for_grant", "1 if history.prior_txns_with_merchant == 0"),
    FeatureDef(
        "log_minutes_since_last_txn",
        "log(1 + min(minutes_since_last_txn, 10080)); null (no earlier payment) -> log(1 + 10080)",
    ),
    FeatureDef("rejected_or_flagged_7d", "history.rejected_or_flagged_7d"),
)
FEATURE_NAMES: Final[tuple[str, ...]] = tuple(f.name for f in FEATURES)


def _ratio(numerator: int, denominator: int) -> float:
    if denominator <= 0:
        return RATIO_CAP if numerator > 0 else 0.0
    return min(numerator / denominator, RATIO_CAP)


def _minutes_since_last(req: AssessRequest) -> float:
    minutes = req.history.minutes_since_last_txn
    return MINUTES_CAP if minutes is None else min(float(minutes), MINUTES_CAP)


def extract_features(req: AssessRequest) -> np.ndarray:
    """Model feature vector (order = FEATURE_NAMES)."""
    m, g, h = req.merchant, req.grant, req.history
    hour = ist_decimal_hour(req.timestamp)
    angle = 2.0 * math.pi * hour / 24.0
    category_mismatch = m.category is not None and m.category.value != req.declared_category.value
    merchant_age = 0.0 if m.registered_days is None else math.log1p(float(m.registered_days))
    return np.array(
        [
            math.log1p(req.amount_paise / 100.0),
            _ratio(req.amount_paise, g.total_paise),
            _ratio(req.amount_paise, g.available_paise),
            math.sin(angle),
            math.cos(angle),
            float(h.txn_count_24h),
            float(h.txn_count_7d),
            float(h.distinct_merchants_7d),
            1.0 if m.verified else 0.0,
            merchant_age,
            1.0 if category_mismatch else 0.0,
            1.0 if h.prior_txns_with_merchant == 0 else 0.0,
            math.log1p(_minutes_since_last(req)),
            float(h.rejected_or_flagged_7d),
        ],
        dtype=np.float64,
    )


def extract_matrix(requests: Iterable[AssessRequest]) -> np.ndarray:
    rows = [extract_features(r) for r in requests]
    if not rows:
        return np.empty((0, len(FEATURE_NAMES)), dtype=np.float64)
    return np.vstack(rows)


# ------------------------------------------------------------ explanation view


def _minutes_text(minutes: float) -> str:
    minutes = round(minutes, 1)
    if minutes < 1:
        return "under a minute"
    if minutes < 10:
        text = f"{minutes:.1f}".rstrip("0").rstrip(".")
        return "1 minute" if text == "1" else f"{text} minutes"
    if minutes < 60:
        return f"{int(math.floor(minutes))} minutes"
    if minutes < 1440:
        hours = minutes / 60.0
        return f"{hours:.1f} hours"
    days = minutes / 1440.0
    return f"{days:.1f} days" if days < 7 else "7 days or more"


def _days_text(days: float) -> str:
    whole = int(round(days))
    return f"{group_indian(whole)} day" if whole == 1 else f"{group_indian(whole)} days"


def _days_range(lo: float, hi: float) -> str:
    return f"{group_indian(int(round(lo)))} to {_days_text(hi)}"


def _hour_range(lo: float, hi: float) -> str:
    return f"{format_hour(lo)} to {format_hour(hi)} IST"


def _pct_text(ratio: float) -> str:
    pct = ratio * 100.0
    text = f"{pct:.0f}" if pct >= 10 else f"{pct:.1f}".rstrip("0").rstrip(".")
    return f"{text}%"


def _count_text(value: float) -> str:
    return str(int(round(value)))


@dataclass(frozen=True)
class ExplainFeature:
    """A feature as explained to people, in natural units.

    ``to_space``/``from_space`` map natural values into the space used for
    percentiles, tail probabilities and distances (log for skewed quantities,
    a 05:00-anchored clock for time of day so the night is one contiguous tail).
    """

    name: str
    label: str
    model_features: tuple[str, ...]
    unit: str
    topic: str
    to_space: Callable[[float], float]
    from_space: Callable[[float], float]
    fmt: Callable[[float], str]
    decimals: int
    min_scale: float
    phrase_high: str | None
    phrase_low: str | None
    fmt_range: Callable[[float, float], str] | None = None

    def range_text(self, lo: float, hi: float) -> str:
        if math.isclose(lo, hi):
            return self.fmt(lo)
        if self.fmt_range is not None:
            return self.fmt_range(lo, hi)
        return f"{self.fmt(lo)} to {self.fmt(hi)}"


def _identity(x: float) -> float:
    return float(x)


def _shift_hour(h: float) -> float:
    return (float(h) - 5.0) % 24.0


def _unshift_hour(x: float) -> float:
    return (float(x) + 5.0) % 24.0


def _log1p(x: float) -> float:
    return math.log1p(max(float(x), 0.0))


def _expm1(x: float) -> float:
    return math.expm1(float(x))


EXPLAIN_FEATURES: Final[tuple[ExplainFeature, ...]] = (
    ExplainFeature(
        "amount_rupees",
        "Payment amount",
        ("log_amount_rupees",),
        "INR",
        "amount_grant",
        _log1p,
        _expm1,
        format_rupees,
        2,
        0.5,
        "the payment is unusually large",
        "the payment is unusually small",
    ),
    ExplainFeature(
        "amount_to_grant_ratio",
        "Payment size relative to the grant",
        ("amount_to_grant_ratio",),
        "fraction of total grant",
        "amount_grant",
        _identity,
        _identity,
        _pct_text,
        3,
        0.05,
        "the payment is unusually large for this grant",
        None,
    ),
    ExplainFeature(
        "amount_to_available_ratio",
        "Payment size relative to the remaining balance",
        ("amount_to_available_ratio",),
        "fraction of available balance",
        "amount_available",
        _identity,
        _identity,
        _pct_text,
        3,
        0.05,
        "the payment uses an unusually large share of the remaining balance",
        None,
    ),
    ExplainFeature(
        "ist_hour",
        "Payment time",
        ("hour_sin", "hour_cos"),
        "IST hour of day (decimal)",
        "time",
        _shift_hour,
        _unshift_hour,
        lambda h: f"{format_hour(h)} IST",
        2,
        1.0,
        "the payment time is unusual",
        "the payment time is unusual",
        _hour_range,
    ),
    ExplainFeature(
        "txn_count_24h",
        "Number of payments from this grant in the last 24 hours",
        ("txn_count_24h",),
        "count",
        "velocity",
        _identity,
        _identity,
        _count_text,
        0,
        1.0,
        "there are unusually many payments in the last 24 hours",
        None,
    ),
    ExplainFeature(
        "txn_count_7d",
        "Number of payments from this grant in the last 7 days",
        ("txn_count_7d",),
        "count",
        "velocity",
        _identity,
        _identity,
        _count_text,
        0,
        1.0,
        "there are unusually many payments in the last 7 days",
        None,
    ),
    ExplainFeature(
        "distinct_merchants_7d",
        "Number of different merchants paid in the last 7 days",
        ("distinct_merchants_7d",),
        "count",
        "merchant_spread",
        _identity,
        _identity,
        _count_text,
        0,
        1.0,
        "the grant is being used at unusually many merchants",
        None,
    ),
    ExplainFeature(
        "merchant_verified",
        "Merchant verification",
        ("merchant_verified",),
        "flag (1 = verified)",
        "merchant",
        _identity,
        _identity,
        _count_text,
        0,
        1.0,
        None,
        "the merchant is not verified",
    ),
    ExplainFeature(
        "merchant_age_days",
        "Merchant account age",
        ("log_merchant_age_days",),
        "days",
        "merchant_age",
        _log1p,
        _expm1,
        _days_text,
        1,
        0.5,
        None,
        "the merchant account is unusually new",
        _days_range,
    ),
    ExplainFeature(
        "category_mismatch",
        "Merchant category versus declared purpose",
        ("category_mismatch",),
        "flag (1 = mismatch)",
        "category",
        _identity,
        _identity,
        _count_text,
        0,
        1.0,
        "the merchant category differs from the declared purpose",
        None,
    ),
    ExplainFeature(
        "new_merchant_for_grant",
        "First payment to this merchant",
        ("new_merchant_for_grant",),
        "flag (1 = first payment)",
        "merchant",
        _identity,
        _identity,
        _count_text,
        0,
        1.0,
        None,
        None,
    ),
    ExplainFeature(
        "minutes_since_last_txn",
        "Time since the previous payment",
        ("log_minutes_since_last_txn",),
        "minutes (capped at 10080)",
        "rapid_repeat",
        _log1p,
        _expm1,
        _minutes_text,
        1,
        0.5,
        None,
        "the payment closely follows the previous one",
    ),
    ExplainFeature(
        "rejected_or_flagged_7d",
        "Declined or flagged payments in the last 7 days",
        ("rejected_or_flagged_7d",),
        "count",
        "history",
        _identity,
        _identity,
        _count_text,
        0,
        1.0,
        "several recent payments were declined or flagged",
        None,
    ),
)
EXPLAIN_BY_NAME: Final[dict[str, ExplainFeature]] = {f.name: f for f in EXPLAIN_FEATURES}


def explanation_values(req: AssessRequest) -> dict[str, float | None]:
    """Natural-unit values for each explanation feature (None = not known)."""
    m, g, h = req.merchant, req.grant, req.history
    category_mismatch = m.category is not None and m.category.value != req.declared_category.value
    return {
        "amount_rupees": req.amount_paise / 100.0,
        "amount_to_grant_ratio": _ratio(req.amount_paise, g.total_paise),
        "amount_to_available_ratio": _ratio(req.amount_paise, g.available_paise),
        "ist_hour": ist_decimal_hour(req.timestamp),
        "txn_count_24h": float(h.txn_count_24h),
        "txn_count_7d": float(h.txn_count_7d),
        "distinct_merchants_7d": float(h.distinct_merchants_7d),
        "merchant_verified": 1.0 if m.verified else 0.0,
        "merchant_age_days": None if m.registered_days is None else float(m.registered_days),
        "category_mismatch": 1.0 if category_mismatch else 0.0,
        "new_merchant_for_grant": 1.0 if h.prior_txns_with_merchant == 0 else 0.0,
        "minutes_since_last_txn": _minutes_since_last(req),
        "rejected_or_flagged_7d": float(h.rejected_or_flagged_7d),
    }


def explanation_matrix(requests: Sequence[AssessRequest]) -> dict[str, np.ndarray]:
    """Explanation features in their ranking space, one array per feature (training stats)."""
    columns: dict[str, list[float]] = {f.name: [] for f in EXPLAIN_FEATURES}
    for req in requests:
        values = explanation_values(req)
        for feat in EXPLAIN_FEATURES:
            value = values[feat.name]
            columns[feat.name].append(feat.to_space(0.0 if value is None else value))
    return {name: np.asarray(col, dtype=np.float64) for name, col in columns.items()}
