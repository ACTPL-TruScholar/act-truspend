"""Rule signals fire exactly at the spec boundaries (docs/guardian-ai.md, "Rule signals")."""

from __future__ import annotations

import re

import pytest

from app import rules
from app.rules import EDUCATION_MCCS, SIGNAL_SPECS, evaluate_rules
from app.schemas import Severity, SignalCode
from app.util import format_inr, share_text

from .helpers import UNKNOWN_MERCHANT, request

SPEC_TABLE = {
    "UNKNOWN_MERCHANT": ("HIGH", 35),
    "NON_EDUCATION_MCC": ("HIGH", 35),
    "UNVERIFIED_MERCHANT": ("HIGH", 30),
    "CATEGORY_MISMATCH": ("MEDIUM", 20),
    "NEW_MERCHANT_ACCOUNT": ("MEDIUM", 15),
    "HIGH_AMOUNT_RATIO": ("MEDIUM", 15),
    "HIGH_VELOCITY": ("MEDIUM", 15),
    "RECENT_DECLINES": ("MEDIUM", 12),
    "DRAINS_BALANCE": ("MEDIUM", 10),
    "RAPID_REPEAT": ("LOW", 10),
    "ODD_HOUR": ("LOW", 8),
    "MERCHANT_SPREAD": ("LOW", 8),
    "EARLY_LARGE_SPEND": ("LOW", 8),
}


def codes(**overrides) -> set[str]:
    return {s.code.value for s in evaluate_rules(request(**overrides))}


def test_signal_table_matches_spec() -> None:
    assert {c.value: (sev.value, pts) for c, (sev, pts) in SIGNAL_SPECS.items()} == SPEC_TABLE
    assert list(SIGNAL_SPECS) == [SignalCode(c) for c in SPEC_TABLE]  # spec order
    assert len(rules.RULES) == len(SPEC_TABLE)


def test_spec_example_fires_nothing() -> None:
    assert evaluate_rules(request()) == []


# ------------------------------------------------------------------- merchant


def test_unknown_merchant() -> None:
    assert "UNKNOWN_MERCHANT" in codes(merchant=UNKNOWN_MERCHANT)
    assert "UNKNOWN_MERCHANT" not in codes()
    # An unregistered payee is not *also* an unverified registered merchant.
    assert "UNVERIFIED_MERCHANT" not in codes(merchant=UNKNOWN_MERCHANT)


@pytest.mark.parametrize("mcc", sorted(EDUCATION_MCCS))
def test_education_mccs_do_not_fire(mcc: str) -> None:
    assert "NON_EDUCATION_MCC" not in codes(merchant={"mcc": mcc})


@pytest.mark.parametrize("mcc", ["5732", "5812", "7995", "0000", "8298", "8300"])
def test_non_education_mcc_fires(mcc: str) -> None:
    assert "NON_EDUCATION_MCC" in codes(merchant={"mcc": mcc})


def test_non_education_mcc_needs_known_mcc() -> None:
    assert "NON_EDUCATION_MCC" not in codes(merchant={"mcc": None})


def test_unverified_merchant() -> None:
    assert "UNVERIFIED_MERCHANT" in codes(merchant={"verified": False})
    assert "UNVERIFIED_MERCHANT" not in codes(merchant={"verified": True})


def test_category_mismatch() -> None:
    assert "CATEGORY_MISMATCH" in codes(merchant={"category": "ELECTRONICS"})
    assert "CATEGORY_MISMATCH" in codes(merchant={"category": "BOOKS"})  # literal: any difference
    assert "CATEGORY_MISMATCH" not in codes(merchant={"category": "ONLINE_COURSE"})
    assert "CATEGORY_MISMATCH" not in codes(merchant={"category": None})


@pytest.mark.parametrize(
    ("days", "fires"),
    [(0, True), (29, True), (29.99, True), (30, False), (31, False), (None, False)],
)
def test_new_merchant_account_boundary(days, fires: bool) -> None:
    assert ("NEW_MERCHANT_ACCOUNT" in codes(merchant={"registered_days": days})) is fires


# --------------------------------------------------------------------- amount


@pytest.mark.parametrize(
    ("amount", "total", "fires"),
    [
        (500_001, 1_000_000, True),
        (500_000, 1_000_000, False),  # exactly 50% is not "> 50%"
        (499_999, 1_000_000, False),
        (500_000, 999_999, True),  # 50.00005%
        (499_999, 999_999, False),
    ],
)
def test_high_amount_ratio_boundary(amount: int, total: int, fires: bool) -> None:
    got = codes(amount_paise=amount, grant={"total_paise": total, "available_paise": total})
    assert ("HIGH_AMOUNT_RATIO" in got) is fires


@pytest.mark.parametrize(
    ("amount", "available", "fires"),
    [
        (900_000, 1_000_000, True),  # exactly 90%
        (899_999, 1_000_000, False),
        (950_000, 1_000_000, True),
        (100, 0, True),  # nothing available
        (0, 0, True),
        (0, 1_000_000, False),
    ],
)
def test_drains_balance_boundary(amount: int, available: int, fires: bool) -> None:
    got = codes(amount_paise=amount, grant={"available_paise": available})
    assert ("DRAINS_BALANCE" in got) is fires


@pytest.mark.parametrize(
    ("days", "amount", "fires"),
    [
        (0, 300_001, True),
        (0, 300_000, False),  # exactly 30% is not "> 30%"
        (0.99, 300_001, True),
        (1, 300_001, False),
        (3, 900_000, False),
    ],
)
def test_early_large_spend_boundary(days, amount: int, fires: bool) -> None:
    got = codes(amount_paise=amount, grant={"days_since_activation": days})
    assert ("EARLY_LARGE_SPEND" in got) is fires


# -------------------------------------------------------------------- history


def _history(**values) -> dict:
    base = {"txn_count_24h": 0, "txn_count_7d": 0}
    base.update(values)
    base["txn_count_7d"] = max(base["txn_count_7d"], base["txn_count_24h"])
    return base


@pytest.mark.parametrize(("count", "fires"), [(2, False), (3, True), (4, True)])
def test_high_velocity_boundary(count: int, fires: bool) -> None:
    assert ("HIGH_VELOCITY" in codes(history=_history(txn_count_24h=count))) is fires


@pytest.mark.parametrize(("count", "fires"), [(1, False), (2, True), (5, True)])
def test_recent_declines_boundary(count: int, fires: bool) -> None:
    assert ("RECENT_DECLINES" in codes(history={"rejected_or_flagged_7d": count})) is fires


@pytest.mark.parametrize(
    ("minutes", "fires"),
    [(None, False), (0, True), (4.99, True), (5, False), (5.0, False), (60, False)],
)
def test_rapid_repeat_boundary(minutes, fires: bool) -> None:
    assert ("RAPID_REPEAT" in codes(history={"minutes_since_last_txn": minutes})) is fires


@pytest.mark.parametrize(("count", "fires"), [(3, False), (4, True), (7, True)])
def test_merchant_spread_boundary(count: int, fires: bool) -> None:
    got = codes(history=_history(distinct_merchants_7d=count, txn_count_7d=count))
    assert ("MERCHANT_SPREAD" in got) is fires


@pytest.mark.parametrize(
    ("timestamp", "fires"),
    [
        ("2026-10-04T18:29:59.999Z", False),  # 23:59:59.999 IST
        ("2026-10-04T18:30:00.000Z", True),  # 00:00 IST
        ("2026-10-04T20:30:00.000Z", True),  # 02:00 IST
        ("2026-10-04T23:29:59.999Z", True),  # 04:59:59.999 IST
        ("2026-10-04T23:30:00.000Z", False),  # 05:00 IST
        ("2026-10-05T05:00:00.000Z", False),  # 10:30 IST
        ("2026-10-05T02:00:00+05:30", True),  # explicit IST offset, 02:00 IST
    ],
)
def test_odd_hour_boundary(timestamp: str, fires: bool) -> None:
    assert ("ODD_HOUR" in codes(timestamp=timestamp)) is fires


# ------------------------------------------------------------------- messages


def test_messages_state_the_triggering_fact() -> None:
    def message(code: str, **overrides) -> str:
        return next(s.message for s in evaluate_rules(request(**overrides)) if s.code.value == code)

    assert message("NEW_MERCHANT_ACCOUNT", merchant={"registered_days": 12}) == (
        "Merchant registered on TruSpend 12 days ago."
    )
    assert message("NEW_MERCHANT_ACCOUNT", merchant={"registered_days": 1}) == (
        "Merchant registered on TruSpend 1 day ago."
    )
    assert message("HIGH_AMOUNT_RATIO", amount_paise=600_000) == (
        "Amount of ₹6,000 is 60% of the total grant of ₹10,000, which is high for a single payment."
    )
    assert "just over 50%" in message("HIGH_AMOUNT_RATIO", amount_paise=500_001)
    assert (
        message("DRAINS_BALANCE", amount_paise=950_000, grant={"available_paise": 955_000})
        == "Amount of ₹9,500 would use 99.4% of the available balance of ₹9,550."
    )
    assert "02:00 IST" in message("ODD_HOUR", timestamp="2026-10-04T20:30:00.000Z")
    assert "5532" in message("NON_EDUCATION_MCC", merchant={"mcc": "5532"})
    assert "'Electronics'" in message("CATEGORY_MISMATCH", merchant={"category": "ELECTRONICS"})
    assert "3 payments" in message("HIGH_VELOCITY", history=_history(txn_count_24h=3))
    assert "2.5 minutes" in message("RAPID_REPEAT", history={"minutes_since_last_txn": 2.5})
    assert "less than a minute" in message("RAPID_REPEAT", history={"minutes_since_last_txn": 0.4})
    assert "4 different merchants" in message(
        "MERCHANT_SPREAD", history=_history(distinct_merchants_7d=4, txn_count_7d=4)
    )
    assert message("RECENT_DECLINES", history={"rejected_or_flagged_7d": 2}).startswith(
        "2 payments"
    )


def test_all_messages_are_plain_and_non_accusatory() -> None:
    everything = request(
        amount_paise=950_000,
        timestamp="2026-10-04T20:30:00.000Z",
        merchant=UNKNOWN_MERCHANT,
        grant={"available_paise": 1_000_000, "days_since_activation": 0},
        history={
            "txn_count_24h": 3,
            "txn_count_7d": 5,
            "distinct_merchants_7d": 4,
            "minutes_since_last_txn": 2,
            "rejected_or_flagged_7d": 2,
        },
    )
    registered = request(
        merchant={"verified": False, "mcc": "5732", "category": "ELECTRONICS", "registered_days": 5}
    )
    signals = evaluate_rules(everything) + evaluate_rules(registered)
    assert {s.code.value for s in signals} == set(SPEC_TABLE)
    banned = re.compile(r"fraud|suspicious|scam|illegal|criminal|cheat|steal|abuse|launder", re.I)
    for s in signals:
        assert not banned.search(s.message), s.message
        assert s.message.endswith("."), s.message
        assert s.severity in Severity


def test_signals_ordered_by_points_with_spec_tie_break() -> None:
    signals = evaluate_rules(
        request(
            amount_paise=950_000,
            timestamp="2026-10-04T20:30:00.000Z",
            merchant={
                "verified": False,
                "mcc": "5732",
                "category": "ELECTRONICS",
                "registered_days": 5,
            },
            grant={"days_since_activation": 0},
            history={"txn_count_24h": 3, "txn_count_7d": 3, "minutes_since_last_txn": 1},
        )
    )
    points = [s.points for s in signals]
    assert points == sorted(points, reverse=True)
    order = [s.code.value for s in signals]
    spec_order = list(SPEC_TABLE)
    for a, b in zip(signals, signals[1:], strict=False):
        if a.points == b.points:
            assert spec_order.index(a.code.value) < spec_order.index(b.code.value), order


# ----------------------------------------------------------------- formatting


@pytest.mark.parametrize(
    ("paise", "text"),
    [
        (0, "₹0"),
        (100, "₹1"),
        (99_900, "₹999"),
        (100_000, "₹1,000"),
        (12_500_000, "₹1,25,000"),
        (1_000_000_000, "₹1,00,00,000"),
        (123_456_789, "₹12,34,567.89"),
        (500_001, "₹5,000.01"),
    ],
)
def test_format_inr_uses_indian_grouping(paise: int, text: str) -> None:
    assert format_inr(paise) == text


def test_share_text_never_contradicts_threshold() -> None:
    assert share_text(600_000, 1_000_000) == "60%"
    assert share_text(500_001, 1_000_000, 50) == "just over 50%"
    assert share_text(994, 1000) == "99.4%"
    assert share_text(9_999, 10_000) == "99.9%"  # floored, never rounded up to 100%
