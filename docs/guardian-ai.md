<img src="assets/truspend-mark.svg" alt="TruSpend" width="44">

# AI-Powered Risk Intelligence — Risk Assessment Contract

AI-Powered Risk Intelligence is TruSpend's transaction-level risk service (`services/guardian-ai`, Python/FastAPI + scikit-learn). It scores a proposed grant transaction and explains why. It **does not decide**: the TruSpend API combines the AI risk score with the programmable consent rules to reach the final decision.

## Privacy boundary

AI-Powered Risk Intelligence receives transaction-level features only. It never receives names, student IDs, credentials, VPAs of students, or any activity outside the grant. It keeps no per-student profile: the `history` block is computed by the API from that grant's own transactions and sent with each request.

## Categories and merchant codes

Grant purpose categories (what a grant can permit):

| Code | Meaning |
|---|---|
| `ONLINE_COURSE` | Online courses |
| `CERTIFICATION` | Certification fees |
| `EXAM_FEE` | Examination fees |
| `BOOKS` | Books and study material |
| `LEARNING_RESOURCES` | Learning resources (software, stationery, lab kits) |

Merchant categories can also be non-education: `ELECTRONICS`, `FOOD_DINING`, `GAMING_BETTING`, `APPAREL`, `TRAVEL`, `OTHER`.

Education MCCs: `8211`, `8220`, `8241`, `8244`, `8249`, `8299`, `5942`, `5943`, `5192`.

## `POST /v1/assess`

### Request

```json
{
  "txn_ref": "TXN-4H8W2K1P",
  "amount_paise": 200000,
  "declared_category": "ONLINE_COURSE",
  "timestamp": "2026-10-05T05:00:00.000Z",
  "merchant": {
    "merchant_id": "MER-LEARNSPHERE",
    "verified": true,
    "mcc": "8299",
    "category": "ONLINE_COURSE",
    "registered_days": 1200
  },
  "grant": {
    "total_paise": 1000000,
    "available_paise": 1000000,
    "days_since_activation": 3,
    "days_to_expiry": 180,
    "permitted_categories": ["ONLINE_COURSE", "CERTIFICATION", "EXAM_FEE", "BOOKS", "LEARNING_RESOURCES"]
  },
  "history": {
    "txn_count_24h": 0,
    "amount_24h_paise": 0,
    "txn_count_7d": 0,
    "distinct_merchants_7d": 0,
    "prior_txns_with_merchant": 0,
    "minutes_since_last_txn": null,
    "rejected_or_flagged_7d": 0
  }
}
```

- `merchant.merchant_id`, `merchant.category`, `merchant.mcc`, `merchant.registered_days` are `null` when the payee VPA is not in TruSpend's merchant registry. `merchant.verified` is then `false`.
- `history.minutes_since_last_txn` is `null` when the grant has no earlier transactions.
- Amounts are integer paise. `timestamp` is UTC; time-of-day features use IST (UTC+05:30).

### Response

```json
{
  "txn_ref": "TXN-4H8W2K1P",
  "risk_score": 12,
  "risk_level": "LOW",
  "signals": [
    {
      "code": "HIGH_AMOUNT_RATIO",
      "severity": "MEDIUM",
      "points": 15,
      "message": "Amount is 60% of the total grant, which is high for a single payment."
    }
  ],
  "anomaly": {
    "score": 0.18,
    "is_anomalous": false,
    "points": 0,
    "contributors": [
      {
        "feature": "amount_to_grant_ratio",
        "value": 0.6,
        "typical_range": [0.02, 0.35],
        "message": "Payment size relative to the grant is above the typical range."
      }
    ]
  },
  "summary": "Low risk: verified education merchant and typical payment pattern.",
  "model_version": "guardian-ai/0.1.0+iforest-3f9a2c1d",
  "assessed_at": "2026-10-05T05:00:00.120Z"
}
```

- `risk_score`: integer 0–100 = `min(100, sum(signal points) + anomaly.points)`.
- `risk_level`: `LOW` (< 30), `MEDIUM` (30–59), `HIGH` (≥ 60).
- `signals`: ordered by points, highest first. Empty when nothing fires.
- `anomaly.score`: 0–1, higher is more anomalous (normalised Isolation Forest score). `anomaly.points`: 0–30.
- `anomaly.contributors`: features furthest outside the typical range seen in training, at most 3. Empty when the transaction looks normal.
- `summary`: one plain-English line suitable for showing to a student or administrator.

### Rule signals

| Code | Severity | Points | Fires when |
|---|---|---|---|
| `UNKNOWN_MERCHANT` | HIGH | 35 | `merchant.merchant_id` is null |
| `NON_EDUCATION_MCC` | HIGH | 35 | `merchant.mcc` is known and not an education MCC |
| `UNVERIFIED_MERCHANT` | HIGH | 30 | merchant is registered but `verified` is false |
| `CATEGORY_MISMATCH` | MEDIUM | 20 | `merchant.category` is known and differs from `declared_category` |
| `NEW_MERCHANT_ACCOUNT` | MEDIUM | 15 | `merchant.registered_days` < 30 |
| `HIGH_AMOUNT_RATIO` | MEDIUM | 15 | amount > 50% of `grant.total_paise` |
| `HIGH_VELOCITY` | MEDIUM | 15 | `history.txn_count_24h` ≥ 3 |
| `RECENT_DECLINES` | MEDIUM | 12 | `history.rejected_or_flagged_7d` ≥ 2 |
| `DRAINS_BALANCE` | MEDIUM | 10 | amount ≥ 90% of `grant.available_paise` |
| `RAPID_REPEAT` | LOW | 10 | `history.minutes_since_last_txn` < 5 |
| `ODD_HOUR` | LOW | 8 | IST hour is 00:00–04:59 |
| `MERCHANT_SPREAD` | LOW | 8 | `history.distinct_merchants_7d` ≥ 4 |
| `EARLY_LARGE_SPEND` | LOW | 8 | `grant.days_since_activation` < 1 and amount > 30% of total |

Messages must be plain, non-accusatory English and must state the fact that triggered the signal (for example, "Merchant registered on TruSpend 12 days ago.").

### Errors

- `422` for schema violations (FastAPI default body).
- The API treats any non-2xx response or timeout (default 2 s) as "risk assessment unavailable" and routes the transaction for manual approval. It never auto-approves without an assessment.

## `GET /health`

```json
{ "status": "ok", "model_version": "guardian-ai/0.1.0+iforest-3f9a2c1d", "trained_at": "<ts>", "training_samples": 5000 }
```

## `GET /v1/model`

Model card: features, training data description (synthetic), evaluation metrics on the labelled synthetic test set (precision, recall, F1, ROC-AUC), thresholds and limitations.
