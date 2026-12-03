"""Rule signals from the AI-Powered Risk Intelligence contract (docs/guardian-ai.md, "Rule signals").

Each rule is a pure function of the request that returns a ``Signal`` or
``None``. Ratio thresholds are evaluated in exact integer arithmetic on paise so
boundaries behave exactly as written in the spec (e.g. "> 50%" vs "≥ 90%").
Messages state the triggering fact in plain, non-accusatory language.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from typing import Final

from .schemas import AssessRequest, Severity, Signal, SignalCode
from .util import format_hour, format_inr, ist_decimal_hour, plural, share_text, to_ist

EDUCATION_MCCS: Final[frozenset[str]] = frozenset(
    {"8211", "8220", "8241", "8244", "8249", "8299", "5942", "5943", "5192"}
)

#: (severity, points) per signal, in the order of the spec table.
SIGNAL_SPECS: Final[dict[SignalCode, tuple[Severity, int]]] = {
    SignalCode.UNKNOWN_MERCHANT: (Severity.HIGH, 35),
    SignalCode.NON_EDUCATION_MCC: (Severity.HIGH, 35),
    SignalCode.UNVERIFIED_MERCHANT: (Severity.HIGH, 30),
    SignalCode.CATEGORY_MISMATCH: (Severity.MEDIUM, 20),
    SignalCode.NEW_MERCHANT_ACCOUNT: (Severity.MEDIUM, 15),
    SignalCode.HIGH_AMOUNT_RATIO: (Severity.MEDIUM, 15),
    SignalCode.HIGH_VELOCITY: (Severity.MEDIUM, 15),
    SignalCode.RECENT_DECLINES: (Severity.MEDIUM, 12),
    SignalCode.DRAINS_BALANCE: (Severity.MEDIUM, 10),
    SignalCode.RAPID_REPEAT: (Severity.LOW, 10),
    SignalCode.ODD_HOUR: (Severity.LOW, 8),
    SignalCode.MERCHANT_SPREAD: (Severity.LOW, 8),
    SignalCode.EARLY_LARGE_SPEND: (Severity.LOW, 8),
}

# Thresholds (kept as named constants so tests and the model card can cite them).
NEW_MERCHANT_MAX_DAYS: Final = 30  # fires when registered_days < 30
HIGH_AMOUNT_RATIO_PCT: Final = 50  # fires when amount > 50% of total
HIGH_VELOCITY_MIN_24H: Final = 3  # fires when txn_count_24h >= 3
RECENT_DECLINES_MIN_7D: Final = 2  # fires when rejected_or_flagged_7d >= 2
DRAINS_BALANCE_PCT: Final = 90  # fires when amount >= 90% of available
RAPID_REPEAT_MAX_MINUTES: Final = 5  # fires when minutes_since_last_txn < 5
ODD_HOUR_END_IST: Final = 5  # fires when IST hour is 00:00-04:59
MERCHANT_SPREAD_MIN_7D: Final = 4  # fires when distinct_merchants_7d >= 4
EARLY_SPEND_MAX_DAYS: Final = 1  # fires when days_since_activation < 1 ...
EARLY_SPEND_RATIO_PCT: Final = 30  # ... and amount > 30% of total

CATEGORY_LABELS: Final[dict[str, str]] = {
    "ONLINE_COURSE": "Online course",
    "CERTIFICATION": "Certification",
    "EXAM_FEE": "Exam fee",
    "BOOKS": "Books",
    "LEARNING_RESOURCES": "Learning resources",
    "ELECTRONICS": "Electronics",
    "FOOD_DINING": "Food and dining",
    "GAMING_BETTING": "Gaming and betting",
    "APPAREL": "Apparel",
    "TRAVEL": "Travel",
    "OTHER": "Other",
}


def _signal(code: SignalCode, message: str) -> Signal:
    severity, points = SIGNAL_SPECS[code]
    return Signal(code=code, severity=severity, points=points, message=message)


def _floor_tenths(value: float) -> str:
    tenths = math.floor(value * 10 + 1e-9)
    return str(tenths // 10) if tenths % 10 == 0 else f"{tenths / 10:.1f}"


# ------------------------------------------------------------------ the rules


def unknown_merchant(req: AssessRequest) -> Signal | None:
    if req.merchant.merchant_id is not None:
        return None
    return _signal(
        SignalCode.UNKNOWN_MERCHANT, "The payee is not in the TruSpend merchant registry."
    )


def non_education_mcc(req: AssessRequest) -> Signal | None:
    mcc = req.merchant.mcc
    if mcc is None or mcc in EDUCATION_MCCS:
        return None
    return _signal(
        SignalCode.NON_EDUCATION_MCC,
        f"Merchant category code {mcc} is not one of the education category codes.",
    )


def unverified_merchant(req: AssessRequest) -> Signal | None:
    if not req.merchant.is_registered or req.merchant.verified:
        return None
    return _signal(
        SignalCode.UNVERIFIED_MERCHANT,
        "The merchant is registered on TruSpend but is not yet verified.",
    )


def category_mismatch(req: AssessRequest) -> Signal | None:
    merchant_category = req.merchant.category
    if merchant_category is None or merchant_category.value == req.declared_category.value:
        return None
    declared = CATEGORY_LABELS[req.declared_category.value]
    registered = CATEGORY_LABELS[merchant_category.value]
    return _signal(
        SignalCode.CATEGORY_MISMATCH,
        f"The payment is declared as '{declared}' but the merchant is registered "
        f"under '{registered}'.",
    )


def new_merchant_account(req: AssessRequest) -> Signal | None:
    days = req.merchant.registered_days
    if days is None or not days < NEW_MERCHANT_MAX_DAYS:
        return None
    whole_days = math.floor(days)
    when = "today" if whole_days < 1 else f"{plural(whole_days, 'day')} ago"
    return _signal(SignalCode.NEW_MERCHANT_ACCOUNT, f"Merchant registered on TruSpend {when}.")


def high_amount_ratio(req: AssessRequest) -> Signal | None:
    amount, total = req.amount_paise, req.grant.total_paise
    if not amount * 100 > HIGH_AMOUNT_RATIO_PCT * total:
        return None
    share = share_text(amount, total, HIGH_AMOUNT_RATIO_PCT)
    return _signal(
        SignalCode.HIGH_AMOUNT_RATIO,
        f"Amount of {format_inr(amount)} is {share} of the total grant of {format_inr(total)}, "
        "which is high for a single payment.",
    )


def high_velocity(req: AssessRequest) -> Signal | None:
    count = req.history.txn_count_24h
    if count < HIGH_VELOCITY_MIN_24H:
        return None
    return _signal(
        SignalCode.HIGH_VELOCITY,
        f"This grant already has {plural(count, 'payment')} in the last 24 hours.",
    )


def recent_declines(req: AssessRequest) -> Signal | None:
    count = req.history.rejected_or_flagged_7d
    if count < RECENT_DECLINES_MIN_7D:
        return None
    return _signal(
        SignalCode.RECENT_DECLINES,
        f"{plural(count, 'payment')} from this grant were declined or flagged in the last 7 days.",
    )


def drains_balance(req: AssessRequest) -> Signal | None:
    amount, available = req.amount_paise, req.grant.available_paise
    if not amount * 100 >= DRAINS_BALANCE_PCT * available:
        return None
    if available == 0:
        message = "The grant has no available balance left (₹0)."
    elif amount > available:
        message = (
            f"Amount of {format_inr(amount)} is more than the available balance of "
            f"{format_inr(available)}."
        )
    elif amount == available:
        message = f"Amount of {format_inr(amount)} would use the entire available balance."
    else:
        message = (
            f"Amount of {format_inr(amount)} would use {share_text(amount, available)} of the "
            f"available balance of {format_inr(available)}."
        )
    return _signal(SignalCode.DRAINS_BALANCE, message)


def rapid_repeat(req: AssessRequest) -> Signal | None:
    minutes = req.history.minutes_since_last_txn
    if minutes is None or not minutes < RAPID_REPEAT_MAX_MINUTES:
        return None
    if minutes < 1:
        gap = "less than a minute"
    else:
        text = _floor_tenths(minutes)
        gap = f"{text} minute" if text == "1" else f"{text} minutes"
    return _signal(
        SignalCode.RAPID_REPEAT, f"The previous payment from this grant was made {gap} ago."
    )


def odd_hour(req: AssessRequest) -> Signal | None:
    if to_ist(req.timestamp).hour >= ODD_HOUR_END_IST:
        return None
    return _signal(
        SignalCode.ODD_HOUR,
        f"Payment time is {format_hour(ist_decimal_hour(req.timestamp))} IST, "
        "which is between midnight and 5 am.",
    )


def merchant_spread(req: AssessRequest) -> Signal | None:
    count = req.history.distinct_merchants_7d
    if count < MERCHANT_SPREAD_MIN_7D:
        return None
    return _signal(
        SignalCode.MERCHANT_SPREAD,
        f"This grant has been used at {plural(count, 'different merchant')} in the last 7 days.",
    )


def early_large_spend(req: AssessRequest) -> Signal | None:
    amount, total = req.amount_paise, req.grant.total_paise
    if not (
        req.grant.days_since_activation < EARLY_SPEND_MAX_DAYS
        and amount * 100 > EARLY_SPEND_RATIO_PCT * total
    ):
        return None
    share = share_text(amount, total, EARLY_SPEND_RATIO_PCT)
    return _signal(
        SignalCode.EARLY_LARGE_SPEND,
        f"Amount of {format_inr(amount)} is {share} of the total grant, and the grant was "
        "activated less than a day ago.",
    )


#: All rules in spec-table order (also the tie-break order for equal points).
RULES: Final[tuple[Callable[[AssessRequest], Signal | None], ...]] = (
    unknown_merchant,
    non_education_mcc,
    unverified_merchant,
    category_mismatch,
    new_merchant_account,
    high_amount_ratio,
    high_velocity,
    recent_declines,
    drains_balance,
    rapid_repeat,
    odd_hour,
    merchant_spread,
    early_large_spend,
)


def evaluate_rules(req: AssessRequest) -> list[Signal]:
    """Run every rule; return fired signals ordered by points (highest first).

    ``sorted`` is stable, so signals with equal points keep the spec-table order.
    """
    fired = [signal for rule in RULES if (signal := rule(req)) is not None]
    return sorted(fired, key=lambda s: -s.points)
