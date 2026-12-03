"""Train, evaluate and save the AI-Powered Risk Intelligence anomaly model.

    python -m training.train [--model-path models/guardian_iforest.joblib]

Writes the joblib bundle and ``model_card.json`` next to it. Training is
deterministic: the same code, seeds and library versions produce a
byte-identical bundle (and therefore the same model version string).
"""

from __future__ import annotations

import argparse
import logging
import platform
import time
from collections import Counter, defaultdict
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import sklearn
from sklearn.ensemble import IsolationForest
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score

from app import SERVICE_VERSION
from app.features import (
    EXPLAIN_FEATURES,
    FEATURES,
    MINUTES_CAP,
    RATIO_CAP,
    explanation_matrix,
    extract_matrix,
)
from app.model import (
    BUNDLE_FORMAT,
    CLEARLY_OUT_OF_RANGE_TAIL,
    DEFAULT_MODEL_PATH,
    EXPLAIN_HIGH_PCT,
    EXPLAIN_LOW_PCT,
    MAX_CONTRIBUTORS,
    GuardianModel,
    build_calibration,
    build_explain_stats,
    card_path_for,
    save_bundle,
    version_for,
    write_json_atomic,
)
from app.rules import EDUCATION_MCCS, SIGNAL_SPECS
from app.schemas import AssessRequest, RiskLevel
from app.scoring import HIGH_FROM, MEDIUM_FROM, assess_batch

from .generate_dataset import (
    EVAL_SEED,
    N_EVAL_NORMAL,
    N_TRAIN,
    TRAIN_SEED,
    LabelledExample,
    generate_eval_set,
    generate_normal,
)

log = logging.getLogger("guardian_ai.train")

IFOREST_PARAMS: dict[str, Any] = {
    "n_estimators": 200,
    "max_samples": 256,
    "contamination": "auto",
    "max_features": 1.0,
    "bootstrap": False,
}


def _binary_metrics(y_true: np.ndarray, y_pred: np.ndarray, y_score: np.ndarray) -> dict[str, Any]:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    return {
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_score)), 4),
        "confusion_matrix": {"tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn)},
    }


def evaluate(model: GuardianModel, examples: Sequence[LabelledExample]) -> dict[str, Any]:
    """Score the labelled synthetic set through the real service pipeline."""
    requests = [AssessRequest.model_validate(ex.request) for ex in examples]
    responses = assess_batch(requests, model)
    y = np.array([ex.label for ex in examples])
    risk = np.array([r.risk_score for r in responses], dtype=float)
    high = np.array([r.risk_level is RiskLevel.HIGH for r in responses], dtype=int)
    flag = np.array([r.risk_level is not RiskLevel.LOW for r in responses], dtype=int)
    anomaly_score = np.array([r.anomaly.score for r in responses])
    anomalous = np.array([r.anomaly.is_anomalous for r in responses], dtype=int)
    rule_points = np.array([sum(s.points for s in r.signals) for r in responses], dtype=float)

    by_pattern: dict[str, dict[str, Any]] = {}
    groups: dict[str, list[int]] = defaultdict(list)
    for i, ex in enumerate(examples):
        groups[ex.pattern].append(i)
    for pattern, idxs in groups.items():
        sel = np.array(idxs)
        by_pattern[pattern] = {
            "count": len(idxs),
            "label": int(examples[idxs[0]].label),
            "share_high": round(float(high[sel].mean()), 4),
            "share_medium_or_high": round(float(flag[sel].mean()), 4),
            "share_anomalous": round(float(anomalous[sel].mean()), 4),
            "mean_risk_score": round(float(risk[sel].mean()), 2),
        }

    return {
        "dataset": {
            "description": (
                "Labelled synthetic set: fresh normal transactions (different seed and merchant "
                "registry from training) plus anomalous patterns built by mutating normal contexts."
            ),
            "seed": EVAL_SEED,
            "size": len(examples),
            "normal": int((y == 0).sum()),
            "anomalous": int((y == 1).sum()),
            "patterns": dict(Counter(ex.pattern for ex in examples)),
        },
        "positive_class": "anomalous pattern (label = 1)",
        "combined_risk_score": {
            "prediction": f"risk_level == HIGH (risk_score >= {HIGH_FROM})",
            "roc_auc_on": "risk_score",
            **_binary_metrics(y, high, risk),
        },
        "combined_risk_score_medium_or_high": {
            "prediction": f"risk_level in (MEDIUM, HIGH) (risk_score >= {MEDIUM_FROM})",
            "roc_auc_on": "risk_score",
            **_binary_metrics(y, flag, risk),
        },
        "anomaly_model_only": {
            "prediction": "anomaly.is_anomalous (score above the training 95th percentile)",
            "roc_auc_on": "anomaly.score",
            **_binary_metrics(y, anomalous, anomaly_score),
        },
        "rules_only": {
            "prediction": f"sum(signal points) >= {HIGH_FROM}",
            "roc_auc_on": "sum(signal points)",
            **_binary_metrics(y, (rule_points >= HIGH_FROM).astype(int), rule_points),
        },
        "by_pattern": by_pattern,
    }


def build_card(
    *,
    train_requests: Sequence[AssessRequest],
    calibration: dict[str, Any],
    evaluation: dict[str, Any],
) -> dict[str, Any]:
    return {
        "name": "AI-Powered Risk Intelligence transaction anomaly model",
        "service_version": SERVICE_VERSION,
        "intended_use": (
            "Prototype risk scoring of proposed TruSpend purpose-bound education grant payments "
            "(DRUNIX Hackathon 2026). AI-Powered Risk Intelligence scores and explains; it never decides. The "
            "TruSpend API combines the score with consent rules."
        ),
        "algorithm": {
            "type": "IsolationForest (unsupervised, trained on normal transactions only)",
            "library": f"scikit-learn {sklearn.__version__}",
            "params": {**IFOREST_PARAMS, "random_state": TRAIN_SEED},
            "python": platform.python_version(),
            "numpy": np.__version__,
            "joblib": joblib.__version__,
        },
        "training_data": {
            "description": (
                "Synthetic normal education spending generated by simulating whole grant "
                "lifecycles (6-month validity; grant sizes ₹5,000 to ₹50,000) at a synthetic "
                "registry of education merchants (about 96% verified, about 3% benign category "
                "mismatches such as books bought at a stationery shop). History fields are "
                "computed from each simulated grant's own earlier payments."
            ),
            "generator": "training/generate_dataset.py",
            "seed": TRAIN_SEED,
            "samples": len(train_requests),
            "contains_personal_data": False,
            "synthetic": True,
        },
        "features": [{"name": f.name, "description": f.description} for f in FEATURES],
        "feature_constants": {"minutes_cap": MINUTES_CAP, "ratio_cap": RATIO_CAP},
        "explanation_features": [
            {
                "name": f.name,
                "label": f.label,
                "unit": f.unit,
                "derived_from": list(f.model_features),
                "reported_directions": [
                    d for d, p in (("above", f.phrase_high), ("below", f.phrase_low)) if p
                ],
            }
            for f in EXPLAIN_FEATURES
        ],
        "explanations": {
            "typical_range": f"{EXPLAIN_LOW_PCT:.0f}th to {EXPLAIN_HIGH_PCT:.0f}th percentile of training values",
            "ranking": (
                "empirical tail probability in training (rarest first), then distance outside "
                "the typical range"
            ),
            "max_contributors": MAX_CONTRIBUTORS,
            "shown_when": (
                "the transaction is anomalous, or a feature is rarer than "
                f"{CLEARLY_OUT_OF_RANGE_TAIL:.0%} of training payments"
            ),
        },
        "calibration": {
            "raw_score": "-IsolationForest.score_samples(x), in (0, 1], higher = more anomalous",
            "normalisation": (
                "piecewise-linear map anchored on training-score percentiles "
                "(min->0.0, p50->0.2, p95->0.5, p99->0.7, max->0.85, raw 1.0->1.0)"
            ),
            "anchors_raw": [round(x, 6) for x in calibration["anchors_raw"]],
            "anchors_norm": calibration["anchors_norm"],
            "points": (
                "0 unless is_anomalous; otherwise ceil(30 * (score - 0.5) / (0.85 - 0.5)), capped "
                "at 30"
            ),
        },
        "thresholds": {
            "anomaly_threshold_percentile": calibration["threshold_percentile"],
            "anomaly_threshold_raw": round(calibration["threshold_raw"], 6),
            "anomaly_threshold_score": calibration["threshold_norm"],
            "anomaly_max_points": calibration["max_points"],
            "anomaly_full_points_score": calibration["full_points_norm"],
            "risk_levels": {
                "LOW": f"< {MEDIUM_FROM}",
                "MEDIUM": f"{MEDIUM_FROM}-{HIGH_FROM - 1}",
                "HIGH": f">= {HIGH_FROM}",
            },
            "risk_score": "min(100, sum(signal points) + anomaly.points)",
            "rule_signals": [
                {"code": code.value, "severity": sev.value, "points": pts}
                for code, (sev, pts) in SIGNAL_SPECS.items()
            ],
            "education_mccs": sorted(EDUCATION_MCCS),
        },
        "evaluation": evaluation,
        "limitations": [
            "Trained and evaluated only on synthetic data; metrics describe agreement with the "
            "generator's assumptions, not real-world fraud detection performance.",
            "The anomalous evaluation patterns were designed alongside the rules, so the "
            "combined-score metrics are optimistic.",
            "Rule weights and thresholds are hand-set from the contract, not learned or "
            "validated on real outcomes.",
            "Not production-validated: needs real (consented, minimised) data, bias and drift "
            "monitoring, and model-risk governance before any real use.",
            "Scores support, and never replace, the consent rules and human approval in the "
            "TruSpend API.",
        ],
    }


def train(
    model_path: Path = DEFAULT_MODEL_PATH, *, seed: int = TRAIN_SEED, n_train: int = N_TRAIN
) -> dict[str, Any]:
    """Train and evaluate; write the bundle and model card. Returns the model card."""
    started = time.perf_counter()
    train_requests = [AssessRequest.model_validate(r) for r in generate_normal(n_train, seed=seed)]
    X = extract_matrix(train_requests)
    iforest = IsolationForest(**IFOREST_PARAMS, random_state=seed).fit(X)
    raw_train = -iforest.score_samples(X)
    calibration = build_calibration(raw_train)
    bundle: dict[str, Any] = {
        "format": BUNDLE_FORMAT,
        "service_version": SERVICE_VERSION,
        "feature_names": tuple(f.name for f in FEATURES),
        "iforest": iforest,
        "calibration": calibration,
        "explain_stats": build_explain_stats(explanation_matrix(train_requests)),
        "training_samples": len(train_requests),
    }
    candidate = GuardianModel(bundle, version="unsaved", trained_at="unsaved", path=None)
    evaluation = evaluate(candidate, generate_eval_set(EVAL_SEED, N_EVAL_NORMAL))
    card = build_card(train_requests=train_requests, calibration=calibration, evaluation=evaluation)
    train_responses = assess_batch(train_requests, candidate)
    card["levels_in_training"] = dict(
        sorted(Counter(r.risk_level.value for r in train_responses).items())
    )
    bundle["card"] = card

    model_path = Path(model_path)
    save_bundle(bundle, model_path)
    version = version_for(model_path)
    trained_at = datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")
    full_card = {
        "model_version": version,
        "trained_at": trained_at,
        "artefact": model_path.name,
        **card,
    }
    write_json_atomic(full_card, card_path_for(model_path))
    log.info(
        "trained %s on %d samples in %.1fs",
        version,
        len(train_requests),
        time.perf_counter() - started,
    )
    return full_card


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the AI-Powered Risk Intelligence anomaly model.")
    parser.add_argument("--model-path", type=Path, default=DEFAULT_MODEL_PATH)
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
    card = train(args.model_path)
    ev = card["evaluation"]
    print(f"model_version: {card['model_version']}")
    print(f"written: {args.model_path} and {card_path_for(args.model_path)}")
    for key in (
        "combined_risk_score",
        "combined_risk_score_medium_or_high",
        "anomaly_model_only",
        "rules_only",
    ):
        m = ev[key]
        print(
            f"{key:38s} precision={m['precision']:.4f} recall={m['recall']:.4f} "
            f"f1={m['f1']:.4f} roc_auc={m['roc_auc']:.4f}  {m['confusion_matrix']}"
        )
    print("by pattern (share HIGH / share >= MEDIUM / share anomalous / mean score):")
    for pattern, s in ev["by_pattern"].items():
        print(
            f"  {pattern:24s} n={s['count']:4d}  {s['share_high']:.2f} / {s['share_medium_or_high']:.2f} / "
            f"{s['share_anomalous']:.2f} / {s['mean_risk_score']:.1f}"
        )
    print(f"levels in training data: {card['levels_in_training']}")


if __name__ == "__main__":
    main()
