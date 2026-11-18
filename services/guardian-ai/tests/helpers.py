"""Request builders for tests (synthetic values only)."""

from __future__ import annotations

import copy
from typing import Any

from app.schemas import SPEC_EXAMPLE_REQUEST, AssessRequest

UNKNOWN_MERCHANT: dict[str, Any] = {
    "merchant_id": None,
    "verified": False,
    "mcc": None,
    "category": None,
    "registered_days": None,
}


def payload(**overrides: Any) -> dict[str, Any]:
    """Spec example request with top-level and nested (merchant/grant/history) overrides."""
    data = copy.deepcopy(SPEC_EXAMPLE_REQUEST)
    for key, value in overrides.items():
        if isinstance(value, dict) and isinstance(data.get(key), dict):
            data[key].update(copy.deepcopy(value))
        else:
            data[key] = copy.deepcopy(value)
    return data


def request(**overrides: Any) -> AssessRequest:
    return AssessRequest.model_validate(payload(**overrides))


def normal_payload() -> dict[str, Any]:
    """Verified ₹2,000 online-course payment at 11:00 IST, first transaction of the grant."""
    return payload(
        txn_ref="TXN-NORMAL01", amount_paise=200000, timestamp="2026-10-05T05:30:00.000Z"
    )


def bad_payload() -> dict[str, Any]:
    """Unknown payee, ₹9,500 of a ₹10,000 grant at 02:00 IST, 4th payment in 24 hours."""
    return payload(
        txn_ref="TXN-RISKY001",
        amount_paise=950000,
        timestamp="2026-10-04T20:30:00.000Z",  # 02:00 IST on 05-10-2026
        merchant=UNKNOWN_MERCHANT,
        grant={"available_paise": 955000},
        history={
            "txn_count_24h": 3,
            "amount_24h_paise": 45000,
            "txn_count_7d": 3,
            "distinct_merchants_7d": 3,
            "prior_txns_with_merchant": 0,
            "minutes_since_last_txn": 12,
            "rejected_or_flagged_7d": 0,
        },
    )
