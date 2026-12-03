"""Request and response models for the AI-Powered Risk Intelligence contract (docs/guardian-ai.md).

Validation is deliberately strict: unknown fields are rejected, amounts are
non-negative integer paise, counts are integers, booleans must be real JSON
booleans and categories must be one of the documented codes. Any violation is a
422, which the TruSpend API treats as "risk assessment unavailable" and routes
for manual approval, so rejecting doubtful input is the safe failure mode.
"""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from typing import Annotated, Any

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictFloat,
    StrictInt,
    StrictStr,
    field_validator,
    model_validator,
)

# --------------------------------------------------------------------------- enums


class GrantCategory(StrEnum):
    """Purpose categories a learning grant can permit."""

    ONLINE_COURSE = "ONLINE_COURSE"
    CERTIFICATION = "CERTIFICATION"
    EXAM_FEE = "EXAM_FEE"
    BOOKS = "BOOKS"
    LEARNING_RESOURCES = "LEARNING_RESOURCES"


class MerchantCategory(StrEnum):
    """Registry category of a merchant: education categories plus non-education ones."""

    ONLINE_COURSE = "ONLINE_COURSE"
    CERTIFICATION = "CERTIFICATION"
    EXAM_FEE = "EXAM_FEE"
    BOOKS = "BOOKS"
    LEARNING_RESOURCES = "LEARNING_RESOURCES"
    ELECTRONICS = "ELECTRONICS"
    FOOD_DINING = "FOOD_DINING"
    GAMING_BETTING = "GAMING_BETTING"
    APPAREL = "APPAREL"
    TRAVEL = "TRAVEL"
    OTHER = "OTHER"


class RiskLevel(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class Severity(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class SignalCode(StrEnum):
    UNKNOWN_MERCHANT = "UNKNOWN_MERCHANT"
    NON_EDUCATION_MCC = "NON_EDUCATION_MCC"
    UNVERIFIED_MERCHANT = "UNVERIFIED_MERCHANT"
    CATEGORY_MISMATCH = "CATEGORY_MISMATCH"
    NEW_MERCHANT_ACCOUNT = "NEW_MERCHANT_ACCOUNT"
    HIGH_AMOUNT_RATIO = "HIGH_AMOUNT_RATIO"
    HIGH_VELOCITY = "HIGH_VELOCITY"
    RECENT_DECLINES = "RECENT_DECLINES"
    DRAINS_BALANCE = "DRAINS_BALANCE"
    RAPID_REPEAT = "RAPID_REPEAT"
    ODD_HOUR = "ODD_HOUR"
    MERCHANT_SPREAD = "MERCHANT_SPREAD"
    EARLY_LARGE_SPEND = "EARLY_LARGE_SPEND"


# ------------------------------------------------------------------ field types

#: Upper bound for any paise amount (₹1,000 crore); keeps float maths finite.
MAX_PAISE = 10**12
MAX_COUNT = 100_000
MAX_DAYS = 36_500
MAX_MINUTES = 100_000_000

Paise = Annotated[StrictInt, Field(ge=0, le=MAX_PAISE)]
PositivePaise = Annotated[StrictInt, Field(gt=0, le=MAX_PAISE)]
Count = Annotated[StrictInt, Field(ge=0, le=MAX_COUNT)]
# Durations may arrive as whole or fractional numbers; strings and booleans are rejected.
Days = Annotated[StrictInt | StrictFloat, Field(ge=0, le=MAX_DAYS, allow_inf_nan=False)]
Minutes = Annotated[StrictInt | StrictFloat, Field(ge=0, le=MAX_MINUTES, allow_inf_nan=False)]
# Opaque identifiers: restricted charset so they are safe to log.
Identifier = Annotated[
    StrictStr, Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9][A-Za-z0-9_.:\-]{0,63}$")
]
Mcc = Annotated[StrictStr, Field(pattern=r"^[0-9]{4}$")]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


# ---------------------------------------------------------------------- request


class Merchant(_Strict):
    # All fields are required (explicitly null when the payee is not in the registry).
    merchant_id: Identifier | None
    verified: StrictBool
    mcc: Mcc | None
    category: MerchantCategory | None
    registered_days: Days | None

    @model_validator(mode="after")
    def _unregistered_payee_is_consistent(self) -> Merchant:
        if self.merchant_id is None:
            if self.verified:
                raise ValueError("verified must be false when merchant_id is null")
            known = [
                name
                for name in ("mcc", "category", "registered_days")
                if getattr(self, name) is not None
            ]
            if known:
                raise ValueError(
                    "mcc, category and registered_days must be null when merchant_id is null "
                    f"(got values for: {', '.join(known)})"
                )
        return self

    @property
    def is_registered(self) -> bool:
        return self.merchant_id is not None


class Grant(_Strict):
    total_paise: PositivePaise
    available_paise: Paise
    days_since_activation: Days
    days_to_expiry: Days
    permitted_categories: Annotated[
        list[GrantCategory], Field(min_length=1, max_length=len(GrantCategory))
    ]

    @field_validator("permitted_categories")
    @classmethod
    def _no_duplicates(cls, value: list[GrantCategory]) -> list[GrantCategory]:
        if len(set(value)) != len(value):
            raise ValueError("permitted_categories must not contain duplicates")
        return value

    @model_validator(mode="after")
    def _available_within_total(self) -> Grant:
        if self.available_paise > self.total_paise:
            raise ValueError("available_paise must not exceed total_paise")
        return self


class History(_Strict):
    txn_count_24h: Count
    amount_24h_paise: Paise
    txn_count_7d: Count
    distinct_merchants_7d: Count
    prior_txns_with_merchant: Count
    minutes_since_last_txn: Minutes | None
    rejected_or_flagged_7d: Count

    @model_validator(mode="after")
    def _windows_are_consistent(self) -> History:
        if self.txn_count_7d < self.txn_count_24h:
            raise ValueError("txn_count_7d must be greater than or equal to txn_count_24h")
        return self


SPEC_EXAMPLE_REQUEST: dict[str, Any] = {
    "txn_ref": "TXN-4H8W2K1P",
    "amount_paise": 200000,
    "declared_category": "ONLINE_COURSE",
    "timestamp": "2026-10-05T05:00:00.000Z",
    "merchant": {
        "merchant_id": "MER-LEARNSPHERE",
        "verified": True,
        "mcc": "8299",
        "category": "ONLINE_COURSE",
        "registered_days": 1200,
    },
    "grant": {
        "total_paise": 1000000,
        "available_paise": 1000000,
        "days_since_activation": 3,
        "days_to_expiry": 180,
        "permitted_categories": [
            "ONLINE_COURSE",
            "CERTIFICATION",
            "EXAM_FEE",
            "BOOKS",
            "LEARNING_RESOURCES",
        ],
    },
    "history": {
        "txn_count_24h": 0,
        "amount_24h_paise": 0,
        "txn_count_7d": 0,
        "distinct_merchants_7d": 0,
        "prior_txns_with_merchant": 0,
        "minutes_since_last_txn": None,
        "rejected_or_flagged_7d": 0,
    },
}


class AssessRequest(_Strict):
    model_config = ConfigDict(
        extra="forbid", frozen=True, json_schema_extra={"examples": [SPEC_EXAMPLE_REQUEST]}
    )

    txn_ref: Identifier
    amount_paise: Paise
    declared_category: GrantCategory
    timestamp: AwareDatetime
    merchant: Merchant
    grant: Grant
    history: History

    @field_validator("timestamp", mode="before")
    @classmethod
    def _timestamp_must_be_iso_string(cls, value: Any) -> Any:
        # Pydantic would otherwise accept Unix epoch numbers; the contract is an ISO-8601 string.
        if not isinstance(value, (str, datetime)):
            raise ValueError("timestamp must be an ISO-8601 string with a timezone, e.g. ...Z")
        return value


# --------------------------------------------------------------------- response


class Signal(BaseModel):
    code: SignalCode
    severity: Severity
    points: int = Field(ge=0, le=100)
    message: str


class Contributor(BaseModel):
    feature: str
    value: float
    typical_range: tuple[float, float]
    message: str


class Anomaly(BaseModel):
    score: float = Field(ge=0.0, le=1.0)
    is_anomalous: bool
    points: int = Field(ge=0, le=30)
    contributors: list[Contributor] = Field(max_length=3)


class AssessResponse(BaseModel):
    txn_ref: str
    risk_score: int = Field(ge=0, le=100)
    risk_level: RiskLevel
    signals: list[Signal]
    anomaly: Anomaly
    summary: str
    model_version: str
    assessed_at: str


class HealthResponse(BaseModel):
    status: str
    model_version: str
    trained_at: str
    training_samples: int
