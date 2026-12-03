<img src="../../docs/assets/truspend-mark.svg" alt="TruSpend" width="44">

# AI-Powered Risk Intelligence

AI-Powered Risk Intelligence is TruSpend's transaction-level risk service. For each proposed payment from a purpose-bound learning grant (for example a ₹10,000 grant usable only for courses, exam fees, certifications, books and learning resources for 6 months) it returns:

- a risk score from 0 to 100,
- a risk level (LOW, MEDIUM or HIGH),
- the rule signals that fired,
- an anomaly assessment from an Isolation Forest, with the features that look unusual,
- a one-line plain-English summary.

**AI-Powered Risk Intelligence does not decide.** The TruSpend API combines this score with the programmable consent rules to approve, flag, route for approval or reject. Any non-2xx response or timeout is treated as "assessment unavailable" and routed for manual approval.

The authoritative contract is [`../../docs/guardian-ai.md`](../../docs/guardian-ai.md).

> Prototype for DRUNIX Hackathon 2026. All data is synthetic. Not production-validated (see [Limitations](#limitations)).

## Layout

```
app/
  main.py        FastAPI app, routes, lifespan (loads the model; trains it if missing)
  schemas.py     Pydantic v2 request/response models (strict; extra fields forbidden)
  rules.py       the 13 rule signals: one pure function each
  features.py    feature extraction shared by training and inference
  model.py       Isolation Forest wrapper: calibration, points, explanations, load/save
  scoring.py     combines rules and anomaly into score, level and summary
  util.py        IST conversion, ₹ formatting with Indian digit grouping
training/
  generate_dataset.py   deterministic synthetic data (normal and labelled evaluation set)
  train.py              trains, evaluates, writes models/guardian_iforest.joblib and models/model_card.json
models/                 trained artefact and model card (commit-ready)
tests/                  pytest suite
run.sh, Dockerfile
```

## Set up

Requires Python 3.12.

```bash
cd services/guardian-ai
python3.12 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt   # runtime deps + pytest + httpx
```

Pinned runtime dependencies (`requirements.txt`): fastapi 0.142.2, pydantic 2.13.5, uvicorn 0.54.0, scikit-learn 1.9.1, numpy 2.5.3, joblib 1.6.0.

## Train

```bash
.venv/bin/python -m training.train          # about 2 s
```

This writes `models/guardian_iforest.joblib` and `models/model_card.json`. Training is deterministic: the same code, seeds and library versions produce a byte-identical artefact. The model version is content-addressed, as `guardian-ai/0.1.0+iforest-<first 8 hex of sha256 of the joblib>`; the current artefact is `guardian-ai/0.1.0+iforest-593750d5`. If the artefact is missing at start-up, the service trains it automatically.

To dump the synthetic datasets as JSONL for inspection: `.venv/bin/python -m training.generate_dataset --out data/` (`data/` is git-ignored).

## Run

```bash
./run.sh                                     # http://127.0.0.1:8001
# equivalent:
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8001 --no-access-log
```

| Variable | Default | Meaning |
|---|---|---|
| `GUARDIAN_HOST` | `127.0.0.1` | bind address (`run.sh`, `python -m app.main`; the Docker image sets `0.0.0.0`) |
| `GUARDIAN_PORT` | `8001` | port |
| `GUARDIAN_MODEL_PATH` | `models/guardian_iforest.joblib` | model artefact; its model card is read from `model_card.json` in the same directory |
| `GUARDIAN_LOG_LEVEL` | `INFO` | log level of the `guardian_ai` logger |

Docker (image trains the model at build time, runs as a non-root user, exposes 8001 and has a `/health` healthcheck):

```bash
docker build -t truspend/guardian-ai .
docker run --rm -p 8001:8001 truspend/guardian-ai
```

## Test

```bash
.venv/bin/python -m pytest
```

The suite trains a fresh model into a temporary directory (exercising the auto-train path), so it never touches the committed artefact. It covers:

- every rule at its exact boundary,
- the score formula and the cap at 100,
- the risk bands at 29, 30, 59 and 60,
- the exact response shape for the spec example,
- 422s for schema violations,
- a normal transaction scoring LOW and a risky one scoring HIGH,
- determinism of responses and of training,
- latency,
- the health and model endpoints,
- logs never containing request bodies.

## API (summary)

| Endpoint | Purpose |
|---|---|
| `POST /v1/assess` | score one proposed transaction (contract request/response) |
| `GET /health` | `{status, model_version, trained_at, training_samples}` |
| `GET /v1/model` | model card: features, synthetic training data, thresholds, evaluation metrics, limitations |
| `GET /docs` | interactive OpenAPI documentation |

- `risk_score = min(100, sum(signal points) + anomaly.points)`.
- `risk_level` is LOW below 30, MEDIUM from 30 to 59 and HIGH from 60.
- Signals are ordered by points; ties keep the spec-table order.

Example response for the spec's example request:

```json
{
  "txn_ref": "TXN-4H8W2K1P",
  "risk_score": 0,
  "risk_level": "LOW",
  "signals": [],
  "anomaly": { "score": 0.126, "is_anomalous": false, "points": 0, "contributors": [] },
  "summary": "Low risk: verified education merchant and typical payment pattern.",
  "model_version": "guardian-ai/0.1.0+iforest-593750d5",
  "assessed_at": "2026-10-06T04:34:31.506Z"
}
```

A risky payment for comparison: an unregistered payee, ₹9,500 of a ₹10,000 grant, at 02:00 IST, the 4th payment in 24 hours. It scores 100 / HIGH:

- **Signals:** UNKNOWN_MERCHANT, HIGH_AMOUNT_RATIO, HIGH_VELOCITY, DRAINS_BALANCE, ODD_HOUR.
- **Anomaly:** score 0.869 with the full 30 points.
- **Contributors:** merchant account age unknown, payment at 95% of the grant against a typical 2% to 34%, and 3 payments in 24 hours against a typical 0 to 1.
- **Summary:** "High risk: the payee is not in the TruSpend merchant registry and the payment is a large share of the grant, plus 3 other signals."

### How the contract was interpreted

These choices are conservative. Rejecting doubtful input produces a 422, which the API routes for manual approval.

**Strict validation**
- Extra fields are rejected.
- Amounts are integer paise from 0 up to ₹1,000 crore, and `grant.total_paise` must be greater than 0.
- Counts must be integers. Durations (`registered_days`, `days_since_activation`, `days_to_expiry`, `minutes_since_last_txn`) may be whole or fractional, but never strings or booleans.
- `timestamp` must be an ISO-8601 string with a timezone.
- `txn_ref` and `merchant_id` are limited to `[A-Za-z0-9_.:-]` and at most 64 characters, so they are safe to log.

**Categories**
- `declared_category` and `permitted_categories` accept only the five grant purpose categories.
- `merchant.category` also accepts the non-education categories.

**Nullable fields**
- Nullable fields must be present, sent as an explicit `null`.

**Consistency checks (any violation is a 422)**
- When `merchant_id` is null, `verified` must be false and `mcc`, `category` and `registered_days` must be null.
- `available_paise` cannot exceed `total_paise`.
- `txn_count_7d` cannot be less than `txn_count_24h`.

**Rule boundaries**
- Ratio rules use exact integer arithmetic. "More than 50%" and "more than 30%" are strict; "at least 90%" is inclusive.
- `NEW_MERCHANT_ACCOUNT` does not fire for an unregistered payee, whose `registered_days` is null; `UNKNOWN_MERCHANT` covers that case.
- `CATEGORY_MISMATCH` fires on any difference, including between two education categories.
- `DRAINS_BALANCE` fires whenever `available_paise` is 0.
- `history` counts are taken to exclude the payment being assessed.

**Anomaly contributors**
- Contributors are listed when the payment is anomalous, or when a feature is rarer than 1 in 100 training payments. This matches the spec's example of a contributor on a LOW, non-anomalous response.
- Only risk-relevant directions are reported. For example, an unusually large amount is reported; an unusually small grant share is not.

**Spec example**
- The spec's example response (risk_score 12 alongside a 15-point signal) is illustrative only. The service follows the formula.

## Model card summary

**Model:** scikit-learn `IsolationForest` with 200 trees, `max_samples` 256 and seed 20261005. It is trained only on **5,000 synthetic normal** education transactions, generated by simulating whole grant lifecycles so that history fields stay internally consistent.

**Features (14):**

| Area | Features |
|---|---|
| Amount | log amount in ₹; amount ÷ total grant; amount ÷ available balance |
| Time | IST hour as sin and cos |
| History | `txn_count_24h`, `txn_count_7d`, `distinct_merchants_7d`, `rejected_or_flagged_7d` |
| Merchant | verified flag; log merchant age in days (0 for an unknown payee); category-mismatch flag; new-merchant flag (no prior payment to this merchant) |
| Recency | log minutes since the last payment (null becomes 7 days, and longer gaps are capped at 7 days) |

**Calibration:**
- The raw score (`-score_samples`) is mapped piecewise-linearly through training-score percentiles: min → 0, p50 → 0.2, p95 → 0.5, p99 → 0.7, max → 0.85, and raw 1.0 → 1.0.
- `is_anomalous` means the raw score is above the training 95th percentile (normalised 0.5).
- `anomaly.points` = `ceil(30 × (score − 0.5) / 0.35)`, capped at 30. Normal-looking payments get 0.

**Explanations:** the typical range of each feature is its 5th–95th percentile in training. Contributors are ranked by how rare the value is in training, then by distance outside the range, up to 3.

**Evaluation:** a labelled synthetic set of 2,730 transactions, built from a different seed and a different merchant registry from training:

- 2,000 normal transactions.
- 730 anomalous ones across 10 patterns: unregistered payees, non-education merchants, disguised categories, balance draining, velocity bursts, odd-hour new merchants, rapid repeats, mule-like merchants, retries after declines, and subtle odd-hour large payments.

| Predictor (positive = anomalous) | Predicted positive when | Precision | Recall | F1 | ROC-AUC |
|---|---|---|---|---|---|
| **Combined risk score** | risk_level = HIGH | 0.993 | 0.369 | 0.538 | 0.982 |
| Combined risk score | MEDIUM or HIGH | 0.897 | 0.800 | 0.846 | 0.982 |
| Anomaly model alone | is_anomalous | 0.828 | 0.777 | 0.801 | 0.958 |
| Rules alone | rule points ≥ 60 | 0.994 | 0.226 | 0.368 | 0.977 |

How to read these numbers:

- **HIGH is very precise.** Only 2 of the 2,000 normal payments reach HIGH.
- **Most single-pattern anomalies stop at MEDIUM.** The spec's hand-set weights mean one medium-severity pattern does not reach HIGH, so those payments are routed for approval rather than rejected.
- **Normal payments are rarely flagged.** 3% of normal payments reach MEDIUM or above, mostly payments at registered but unverified merchants.
- **The anomaly model adds recall.** For example, it flags 100% of velocity bursts and retries after declines, which the rules alone mostly score below HIGH.

Detection rates for each pattern are in `GET /v1/model` under `evaluation.by_pattern`.

**Latency:**
- 6–10 ms per request measured in the server log.
- About 9 ms median round trip with curl on localhost.
- The model is loaded and warmed up once at start-up.

## Privacy and logging

- The contract carries transaction-level features only: no names, student IDs, credentials, student VPAs or any activity outside the grant.
- AI-Powered Risk Intelligence keeps no per-student state.
- Each request is logged as `txn_ref`, `risk_score`, `risk_level` and `latency_ms` only. Request bodies are never logged, and uvicorn access logs are switched off in `run.sh` and the Docker image.
- The model artefact is a joblib pickle. Load only artefacts you trained yourself, and point `GUARDIAN_MODEL_PATH` only at trusted files.

## Limitations

- **Synthetic data only.** Training and evaluation use generated data. The metrics measure agreement with the generator's assumptions, not real-world fraud detection.
- **Optimistic evaluation.** The anomalous patterns were designed alongside the rules, so the combined-score metrics flatter the system.
- **Hand-set rule weights.** Rule points and thresholds come from the contract. They have not been learned or validated against real outcomes.
- **Not production-validated.** Before any real use this needs:
  - real data collected with consent and minimised (DPDP Act 2023: lawful basis, purpose limitation),
  - bias and fairness review across institutions and regions,
  - drift monitoring and periodic recalibration,
  - security review,
  - model-risk governance with human oversight of decisions.
- **Supports, never replaces.** Scores support the consent rules and human approvers in the TruSpend API; they never replace them.
