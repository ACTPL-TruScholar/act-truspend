"""Deterministic synthetic data for AI-Powered Risk Intelligence.

Everything here is synthetic: merchant ids, transaction refs, amounts and times
are generated from a seeded NumPy random generator. No real or personal data is
used or produced. Records use the exact request shape of ``POST /v1/assess`` so
training and inference share one feature-extraction path.

* ``generate_normal(n, seed)``: ordinary education spending, produced by
  simulating whole grant lifecycles (so history fields such as
  ``txn_count_24h`` or ``available_paise`` are internally consistent).
* ``generate_eval_set(seed)``: a labelled mix of fresh normal transactions and
  anomalous patterns (unregistered payees, non-education merchants, category
  mismatches, balance draining, bursts, odd hours, rapid repeats, ...).

Run ``python -m training.generate_dataset --out data/`` to dump JSONL files.
"""

from __future__ import annotations

import argparse
import json
import math
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, Final

import numpy as np

TRAIN_SEED: Final = 20261005
EVAL_SEED: Final = 20261105
N_TRAIN: Final = 5000
N_EVAL_NORMAL: Final = 2000

GRANT_CATEGORIES: Final = (
    "ONLINE_COURSE",
    "CERTIFICATION",
    "EXAM_FEE",
    "BOOKS",
    "LEARNING_RESOURCES",
)
VALIDITY_DAYS: Final = 180
IST_OFFSET: Final = timedelta(hours=5, minutes=30)
EPOCH: Final = datetime(2026, 1, 1, tzinfo=UTC)

# Per-category: (merchant count, MCC choices, amount median in ₹, lognormal sigma, min ₹, max ₹)
CATEGORY_PROFILES: Final[dict[str, tuple[int, tuple[str, ...], float, float, int, int]]] = {
    "ONLINE_COURSE": (30, ("8299", "8220", "8249"), 1200.0, 0.70, 99, 7000),
    "CERTIFICATION": (15, ("8299", "8249"), 2500.0, 0.50, 500, 8000),
    "EXAM_FEE": (15, ("8220", "8211", "8299"), 1500.0, 0.60, 300, 7500),
    "BOOKS": (25, ("5942", "5192"), 500.0, 0.60, 99, 3500),
    "LEARNING_RESOURCES": (25, ("5943", "5942", "8299", "8244"), 800.0, 0.80, 49, 6000),
}
CATEGORY_WEIGHTS: Final = {
    "ONLINE_COURSE": 0.30,
    "CERTIFICATION": 0.12,
    "EXAM_FEE": 0.13,
    "BOOKS": 0.25,
    "LEARNING_RESOURCES": 0.20,
}
#: Benign "near" mismatches seen in normal spending (e.g. a bookshop selling stationery).
SIBLING_CATEGORIES: Final = {
    "ONLINE_COURSE": ("CERTIFICATION",),
    "CERTIFICATION": ("ONLINE_COURSE", "EXAM_FEE"),
    "EXAM_FEE": ("CERTIFICATION",),
    "BOOKS": ("LEARNING_RESOURCES",),
    "LEARNING_RESOURCES": ("BOOKS",),
}
GRANT_SIZES_RUPEES: Final = (5000, 10000, 15000, 25000, 50000)
GRANT_SIZE_PROBS: Final = (0.15, 0.50, 0.10, 0.18, 0.07)
NON_EDU_MCC: Final = {
    "ELECTRONICS": "5732",
    "FOOD_DINING": "5812",
    "GAMING_BETTING": "7995",
    "APPAREL": "5651",
    "TRAVEL": "4722",
    "OTHER": "5999",
}


@dataclass(frozen=True)
class MerchantProfile:
    merchant_id: str
    verified: bool
    mcc: str
    category: str
    registered_days: int

    def as_payload(self, age_offset_days: int = 0) -> dict[str, Any]:
        return {
            "merchant_id": self.merchant_id,
            "verified": self.verified,
            "mcc": self.mcc,
            "category": self.category,
            "registered_days": self.registered_days + age_offset_days,
        }


@dataclass(frozen=True)
class LabelledExample:
    request: dict[str, Any]
    label: int  # 1 = anomalous / risky pattern, 0 = normal
    pattern: str


# ------------------------------------------------------------------- helpers


def _iso(ts: datetime) -> str:
    return ts.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.") + f"{ts.microsecond // 1000:03d}Z"


def _ist_day_start(ts: datetime) -> datetime:
    """UTC instant of IST midnight for the IST day containing ``ts``."""
    local = (ts + IST_OFFSET).replace(hour=0, minute=0, second=0, microsecond=0)
    return local - IST_OFFSET


def _price(
    rng: np.random.Generator, median: float, sigma: float, lo: int, hi: int, scale: float
) -> int:
    """Amount in paise; mostly 'shop-like' price points (…99, round hundreds)."""
    value = float(np.clip(rng.lognormal(math.log(median), sigma) * scale, lo, hi * max(scale, 1.0)))
    style = rng.random()
    if style < 0.45 and value >= 100:
        value = max(99.0, math.floor(value / 100.0) * 100 - 1)  # ₹1,499 style
    elif style < 0.85:
        value = max(float(lo), round(value / 50.0) * 50)  # round to ₹50
    else:
        value = round(value)
    return int(value) * 100


def _ist_hour(rng: np.random.Generator) -> float:
    """Normal IST time of day for education spending (decimal hours)."""
    u = rng.random()
    if u < 0.80:
        return float(np.clip(rng.normal(14.5, 3.2), 7.0, 23.5))
    if u < 0.95:
        return float(rng.uniform(19.0, 23.99))
    if u < 0.98:
        return float(rng.uniform(0.0, 1.5))  # late-night study purchases (rare)
    return float(rng.uniform(5.5, 7.0))


def build_registry(rng: np.random.Generator) -> dict[str, list[MerchantProfile]]:
    """Synthetic education merchants (mostly verified, a few pending verification)."""
    registry: dict[str, list[MerchantProfile]] = {}
    for category, (count, mccs, *_rest) in CATEGORY_PROFILES.items():
        merchants = []
        for i in range(count):
            if rng.random() < 0.9:
                age = int(np.clip(rng.lognormal(math.log(900), 0.7), 60, 5000))
            else:
                age = int(rng.integers(20, 200))
            merchants.append(
                MerchantProfile(
                    merchant_id=f"MER-SYN-{category[:4]}-{i:03d}",
                    verified=bool(rng.random() < 0.96),
                    mcc=str(rng.choice(mccs)),
                    category=category,
                    registered_days=age,
                )
            )
        registry[category] = merchants
    return registry


def _history(prior: list[dict[str, Any]], ts: datetime, merchant_id: str | None) -> dict[str, Any]:
    day_ago, week_ago = ts - timedelta(hours=24), ts - timedelta(days=7)
    last_24h = [p for p in prior if p["ts"] >= day_ago]
    last_7d = [p for p in prior if p["ts"] >= week_ago]
    minutes = None
    if prior:
        minutes = round((ts - prior[-1]["ts"]).total_seconds() / 60.0, 1)
    return {
        "txn_count_24h": len(last_24h),
        "amount_24h_paise": sum(p["amount"] for p in last_24h),
        "txn_count_7d": len(last_7d),
        "distinct_merchants_7d": len({p["merchant_id"] for p in last_7d}),
        "prior_txns_with_merchant": sum(
            1 for p in prior if merchant_id and p["merchant_id"] == merchant_id
        ),
        "minutes_since_last_txn": minutes,
        "rejected_or_flagged_7d": sum(1 for p in last_7d if p["flagged"]),
    }


# ------------------------------------------------------------- normal spending


def _simulate_grant(
    rng: np.random.Generator,
    registry: dict[str, list[MerchantProfile]],
    grant_idx: int,
    prefix: str,
) -> Iterator[dict[str, Any]]:
    total = int(rng.choice(GRANT_SIZES_RUPEES, p=GRANT_SIZE_PROBS)) * 100
    amount_scale = (total / 1_000_000) ** 0.5
    activation = EPOCH + timedelta(days=float(rng.uniform(0, 270)))
    if rng.random() < 0.75:
        permitted = list(GRANT_CATEGORIES)
    else:
        k = int(rng.integers(2, 5))
        permitted = sorted(
            rng.choice(GRANT_CATEGORIES, size=k, replace=False).tolist(), key=GRANT_CATEGORIES.index
        )
    weights = np.array([CATEGORY_WEIGHTS[c] for c in permitted])
    weights /= weights.sum()

    def pick_merchant() -> MerchantProfile:
        cat = str(rng.choice(permitted, p=weights))
        pool = registry[cat]
        return pool[int(rng.integers(len(pool)))]

    favourites = [pick_merchant() for _ in range(int(rng.integers(1, 4)))]
    n_txns = int(min(15, 1 + rng.poisson(4.5)))
    offsets = np.where(
        rng.random(n_txns) < 0.3,
        rng.exponential(10.0, n_txns),
        rng.uniform(0, VALIDITY_DAYS, n_txns),
    )
    offsets = np.sort(np.clip(offsets, 0, VALIDITY_DAYS - 0.01))

    available = total
    prior: list[dict[str, Any]] = []
    for k, offset in enumerate(offsets):
        day = activation + timedelta(days=float(offset))
        if prior and rng.random() < 0.12:
            # Follow-up purchase in the same study session.
            gap = float(np.clip(rng.lognormal(math.log(25.0), 1.0), 0.5, 600.0))
            ts = prior[-1]["ts"] + timedelta(minutes=gap)
        else:
            ts = _ist_day_start(day) + timedelta(hours=_ist_hour(rng))
        if prior and ts <= prior[-1]["ts"]:
            ts = prior[-1]["ts"] + timedelta(minutes=float(rng.uniform(30, 600)))
        if ts < activation:
            ts = activation + timedelta(minutes=float(rng.uniform(5, 300)))
        if ts >= activation + timedelta(days=VALIDITY_DAYS):
            break

        merchant = (
            favourites[int(rng.integers(len(favourites)))]
            if rng.random() < 0.55
            else pick_merchant()
        )
        declared = merchant.category
        if rng.random() < 0.03:
            options = [c for c in SIBLING_CATEGORIES[declared] if c in permitted]
            if options:
                declared = str(rng.choice(options))

        _, _, median, sigma, lo, hi = CATEGORY_PROFILES[merchant.category]
        amount = _price(rng, median, sigma, lo, hi, amount_scale)
        if amount > available:
            if available >= 10_000 and rng.random() < 0.5:
                amount = available  # legitimately using up the last of the grant
            else:
                break

        days_since = (ts - activation).total_seconds() / 86400.0
        merchant_age_now = int(days_since)  # registry ages are as of grant activation
        request = {
            "txn_ref": f"TXN-{prefix}{grant_idx:05d}{k:02d}",
            "amount_paise": amount,
            "declared_category": declared,
            "timestamp": _iso(ts),
            "merchant": merchant.as_payload(merchant_age_now),
            "grant": {
                "total_paise": total,
                "available_paise": available,
                "days_since_activation": int(days_since),
                "days_to_expiry": max(0, VALIDITY_DAYS - int(days_since)),
                "permitted_categories": permitted,
            },
            "history": _history(prior, ts, merchant.merchant_id),
        }
        yield request
        flagged = bool(rng.random() < 0.04)
        prior.append(
            {"ts": ts, "merchant_id": merchant.merchant_id, "amount": amount, "flagged": flagged}
        )
        available -= amount


def generate_normal(
    n: int = N_TRAIN, seed: int = TRAIN_SEED, prefix: str = "N"
) -> list[dict[str, Any]]:
    """``n`` normal education transactions (deterministic for a given seed)."""
    rng = np.random.default_rng(seed)
    registry = build_registry(rng)
    out: list[dict[str, Any]] = []
    grant_idx = 0
    while len(out) < n:
        out.extend(_simulate_grant(rng, registry, grant_idx, prefix))
        grant_idx += 1
    return out[:n]


# ------------------------------------------------------------ anomalous patterns


def _new_merchant(
    rng: np.random.Generator, idx: int, *, category: str, mcc: str, verified: bool, age: int
) -> dict[str, Any]:
    return {
        "merchant_id": f"MER-SYN-X{idx:05d}",
        "verified": verified,
        "mcc": mcc,
        "category": category,
        "registered_days": age,
    }


def _unknown_merchant() -> dict[str, Any]:
    return {
        "merchant_id": None,
        "verified": False,
        "mcc": None,
        "category": None,
        "registered_days": None,
    }


def _amount_share(
    rng: np.random.Generator, req: dict[str, Any], lo: float, hi: float, *, of: str = "total"
) -> int:
    base = req["grant"]["total_paise"] if of == "total" else req["grant"]["available_paise"]
    amount = int(base * rng.uniform(lo, hi)) // 100 * 100
    return max(100, min(amount, req["grant"]["available_paise"]))


def _set_ist_time(
    rng: np.random.Generator, req: dict[str, Any], lo_hour: float, hi_hour: float
) -> None:
    ts = datetime.fromisoformat(req["timestamp"].replace("Z", "+00:00"))
    ts = _ist_day_start(ts) + timedelta(hours=float(rng.uniform(lo_hour, hi_hour)))
    req["timestamp"] = _iso(ts)


def _mutate(
    rng: np.random.Generator, base: dict[str, Any], pattern: str, idx: int
) -> dict[str, Any]:
    req = json.loads(json.dumps(base))  # deep copy
    req["txn_ref"] = f"TXN-A{idx:05d}"
    h, g = req["history"], req["grant"]
    edu_cat = req["declared_category"]

    if pattern == "unregistered_payee":
        req["merchant"] = _unknown_merchant()
        h["prior_txns_with_merchant"] = 0
        if rng.random() < 0.5:
            req["amount_paise"] = _amount_share(rng, req, 0.35, 0.95)
    elif pattern == "non_education_merchant":
        cat = str(rng.choice(list(NON_EDU_MCC)))
        req["merchant"] = _new_merchant(
            rng,
            idx,
            category=cat,
            mcc=NON_EDU_MCC[cat],
            verified=bool(rng.random() < 0.5),
            age=int(rng.integers(30, 3000)),
        )
        h["prior_txns_with_merchant"] = 0
        if rng.random() < 0.4:
            req["amount_paise"] = _amount_share(rng, req, 0.25, 0.8)
    elif pattern == "disguised_category":
        cat = str(rng.choice(["ELECTRONICS", "GAMING_BETTING", "OTHER", "APPAREL"]))
        req["merchant"] = _new_merchant(
            rng,
            idx,
            category=cat,
            mcc=str(rng.choice(["8299", "5942", "5943"])),
            verified=bool(rng.random() < 0.7),
            age=int(rng.integers(40, 2000)),
        )
        h["prior_txns_with_merchant"] = 0
        req["amount_paise"] = _amount_share(rng, req, 0.15, 0.5)
    elif pattern == "balance_drain":
        req["amount_paise"] = max(
            100, int(g["available_paise"] * rng.uniform(0.9, 1.0)) // 100 * 100
        )
        if rng.random() < 0.5:
            req["merchant"] = _new_merchant(
                rng,
                idx,
                category=edu_cat,
                mcc="8299",
                verified=bool(rng.random() < 0.4),
                age=int(rng.integers(2, 60)),
            )
            h["prior_txns_with_merchant"] = 0
    elif pattern == "velocity_burst":
        n24 = int(rng.integers(3, 9))
        h["txn_count_24h"] = n24
        h["txn_count_7d"] = n24 + int(rng.integers(0, 5))
        h["distinct_merchants_7d"] = int(min(h["txn_count_7d"], rng.integers(3, 8)))
        h["minutes_since_last_txn"] = round(float(rng.uniform(1.0, 40.0)), 1)
        h["prior_txns_with_merchant"] = 0
        avg = int(rng.integers(800, 2500)) * 100
        h["amount_24h_paise"] = avg * n24
        req["amount_paise"] = min(g["available_paise"], int(rng.integers(800, 2500)) * 100)
        if rng.random() < 0.3:
            _set_ist_time(rng, req, 0.0, 4.9)
    elif pattern == "odd_hour_new_merchant":
        _set_ist_time(rng, req, 0.5, 4.5)
        req["merchant"] = _new_merchant(
            rng,
            idx,
            category=edu_cat,
            mcc=str(rng.choice(["8299", "5942"])),
            verified=bool(rng.random() < 0.5),
            age=int(rng.integers(1, 26)),
        )
        h["prior_txns_with_merchant"] = 0
        req["amount_paise"] = _amount_share(rng, req, 0.25, 0.6)
    elif pattern == "rapid_repeat":
        repeats = int(rng.integers(1, 5))
        h["minutes_since_last_txn"] = round(float(rng.uniform(0.2, 4.5)), 1)
        h["prior_txns_with_merchant"] = max(h["prior_txns_with_merchant"], repeats)
        h["txn_count_24h"] = max(h["txn_count_24h"], repeats)
        h["txn_count_7d"] = max(h["txn_count_7d"], h["txn_count_24h"])
        h["distinct_merchants_7d"] = max(1, min(h["distinct_merchants_7d"], h["txn_count_7d"]))
        h["amount_24h_paise"] = max(h["amount_24h_paise"], req["amount_paise"] * h["txn_count_24h"])
    elif pattern == "mule_merchant":
        req["merchant"] = _new_merchant(
            rng,
            idx,
            category=edu_cat,
            mcc=str(rng.choice(["8299", "8249", "5942"])),
            verified=False,
            age=int(rng.integers(1, 21)),
        )
        h["prior_txns_with_merchant"] = 0
        if rng.random() < 0.5:
            g["days_since_activation"] = 0
            g["days_to_expiry"] = VALIDITY_DAYS
        req["amount_paise"] = _amount_share(rng, req, 0.4, 0.9)
    elif pattern == "retry_after_declines":
        h["rejected_or_flagged_7d"] = int(rng.integers(2, 6))
        h["txn_count_24h"] = max(h["txn_count_24h"], int(rng.integers(1, 4)))
        h["txn_count_7d"] = max(h["txn_count_7d"], h["txn_count_24h"])
        h["distinct_merchants_7d"] = max(1, min(h["txn_count_7d"], h["distinct_merchants_7d"] + 1))
        h["minutes_since_last_txn"] = round(float(rng.uniform(5.0, 60.0)), 1)
        h["prior_txns_with_merchant"] = 0
        req["amount_paise"] = _amount_share(rng, req, 0.2, 0.5)
    elif pattern == "subtle_odd_hour_large":
        _set_ist_time(rng, req, 1.0, 4.0)
        req["amount_paise"] = _amount_share(rng, req, 0.3, 0.5)
    else:  # pragma: no cover - guarded by ANOMALY_PATTERNS
        raise ValueError(pattern)
    return req


#: pattern -> number of examples in the evaluation set
ANOMALY_PATTERNS: Final[dict[str, int]] = {
    "unregistered_payee": 90,
    "non_education_merchant": 90,
    "disguised_category": 70,
    "balance_drain": 80,
    "velocity_burst": 80,
    "odd_hour_new_merchant": 70,
    "rapid_repeat": 70,
    "mule_merchant": 80,
    "retry_after_declines": 60,
    "subtle_odd_hour_large": 40,
}


def generate_eval_set(
    seed: int = EVAL_SEED, n_normal: int = N_EVAL_NORMAL
) -> list[LabelledExample]:
    """Labelled evaluation set: fresh normal transactions plus anomalous patterns."""
    normal = generate_normal(n_normal, seed=seed, prefix="E")
    # Separate stream of normal contexts that anomalies are built from.
    contexts = generate_normal(sum(ANOMALY_PATTERNS.values()), seed=seed + 1, prefix="C")
    rng = np.random.default_rng(seed + 2)
    examples = [LabelledExample(r, 0, "normal") for r in normal]
    idx = 0
    for pattern, count in ANOMALY_PATTERNS.items():
        for _ in range(count):
            examples.append(LabelledExample(_mutate(rng, contexts[idx], pattern, idx), 1, pattern))
            idx += 1
    return examples


# -------------------------------------------------------------------------- CLI


def main() -> None:
    parser = argparse.ArgumentParser(description="Dump AI-Powered Risk Intelligence synthetic datasets as JSONL.")
    parser.add_argument("--out", type=Path, default=Path("data"), help="output directory")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with (args.out / "train_normal.jsonl").open("w", encoding="utf-8") as fh:
        for row in generate_normal():
            fh.write(json.dumps(row) + "\n")
    with (args.out / "eval_labelled.jsonl").open("w", encoding="utf-8") as fh:
        for ex in generate_eval_set():
            fh.write(
                json.dumps({"label": ex.label, "pattern": ex.pattern, "request": ex.request}) + "\n"
            )
    print(f"wrote {args.out / 'train_normal.jsonl'} and {args.out / 'eval_labelled.jsonl'}")


if __name__ == "__main__":
    main()
