"""Anomaly model wrapper: load/save, calibrated scoring and explanations.

The artefact is a joblib bundle holding the fitted Isolation Forest, the score
calibration derived from the training data, per-feature training statistics for
explanations and a deterministic model card. It deliberately contains no
timestamps, so training with the same code, seed and library versions yields a
byte-identical file and therefore the same content-addressed model version.

Security note: joblib files are pickles. Only load artefacts you produced
yourself (``GUARDIAN_MODEL_PATH`` must point to a trusted file).
"""

from __future__ import annotations

import hashlib
import json
import logging
import math
import os
import tempfile
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Final

import joblib
import numpy as np
from sklearn.ensemble import IsolationForest

from . import SERVICE_NAME, SERVICE_VERSION
from .features import EXPLAIN_FEATURES, FEATURE_NAMES, ExplainFeature
from .schemas import Contributor

log = logging.getLogger("guardian_ai.model")

BUNDLE_FORMAT: Final = "guardian-ai-bundle/1"
DEFAULT_MODEL_PATH: Final = (
    Path(__file__).resolve().parent.parent / "models" / "guardian_iforest.joblib"
)
MODEL_CARD_NAME: Final = "model_card.json"
ARTEFACT_MODE: Final = 0o644  # world-readable, owner-writable (read-only for a non-root service user)

# Calibration: piecewise-linear map from raw Isolation Forest scores to 0..1.
# Anchors are training-score percentiles -> normalised values. The 95th
# percentile maps to 0.5 and is the anomaly threshold.
CALIBRATION_PERCENTILES: Final = (0.0, 50.0, 95.0, 99.0, 100.0)
CALIBRATION_TARGETS: Final = (0.0, 0.2, 0.5, 0.7, 0.85)
THRESHOLD_PERCENTILE: Final = 95.0
THRESHOLD_NORM: Final = 0.5
MAX_POINTS: Final = 30
FULL_POINTS_NORM: Final = 0.85  # = training maximum; full 30 points from there

# Explanations.
EXPLAIN_LOW_PCT: Final = 5.0
EXPLAIN_HIGH_PCT: Final = 95.0
CLEARLY_OUT_OF_RANGE_TAIL: Final = 0.01  # shown even when not anomalous if rarer than 1 in 100
MAX_CONTRIBUTORS: Final = 3


# ------------------------------------------------------------------ calibration


def build_calibration(raw_train: np.ndarray) -> dict[str, Any]:
    """Derive the raw->normalised score map from training scores (higher = more anomalous)."""
    qs = [float(np.percentile(raw_train, p)) for p in CALIBRATION_PERCENTILES]
    # The raw Isolation Forest score is bounded by 1.0; let the last segment reach 1.0 there.
    xs = [*qs, max(1.0, qs[-1] + 1e-6)]
    ys = [*CALIBRATION_TARGETS, 1.0]
    for i in range(1, len(xs)):  # keep anchors strictly increasing
        if xs[i] <= xs[i - 1]:
            xs[i] = xs[i - 1] + 1e-9
    return {
        "anchors_raw": xs,
        "anchors_norm": ys,
        "anchor_percentiles": [*CALIBRATION_PERCENTILES, None],
        "threshold_percentile": THRESHOLD_PERCENTILE,
        "threshold_raw": qs[CALIBRATION_PERCENTILES.index(THRESHOLD_PERCENTILE)],
        "threshold_norm": THRESHOLD_NORM,
        "max_points": MAX_POINTS,
        "full_points_norm": FULL_POINTS_NORM,
    }


def build_explain_stats(space_columns: dict[str, np.ndarray]) -> dict[str, dict[str, Any]]:
    """Robust per-feature training statistics (in each feature's ranking space)."""
    stats: dict[str, dict[str, Any]] = {}
    for feat in EXPLAIN_FEATURES:
        col = np.sort(np.asarray(space_columns[feat.name], dtype=np.float64))
        stats[feat.name] = {
            "sorted": col,
            "p5": float(np.percentile(col, EXPLAIN_LOW_PCT, method="inverted_cdf")),
            "p95": float(np.percentile(col, EXPLAIN_HIGH_PCT, method="inverted_cdf")),
        }
    return stats


# ---------------------------------------------------------------------- results


@dataclass(frozen=True)
class AnomalyResult:
    raw: float
    score: float
    is_anomalous: bool
    points: int


@dataclass(frozen=True)
class Explanation:
    contributor: Contributor
    phrase: str
    topic: str
    tail: float


def _round(value: float, decimals: int) -> float:
    out = round(float(value), decimals)
    return 0.0 if out == 0 else out  # avoid -0.0


def _contributor_message(
    feat: ExplainFeature, value: float | None, lo: float, hi: float, direction: str
) -> str:
    rng = feat.range_text(lo, hi)
    if feat.name == "merchant_verified":
        return "Merchant is not verified, while typical grant payments go to verified merchants."
    if feat.name == "category_mismatch":
        return (
            "Merchant category differs from the declared purpose, which is uncommon for typical "
            "grant payments."
        )
    if feat.name == "merchant_age_days" and value is None:
        return (
            "Merchant account age is unknown because the payee is not in the registry "
            f"(typical range {rng})."
        )
    if feat.name == "ist_hour":
        return f"{feat.label} ({feat.fmt(value or 0.0)}) is outside the typical range ({rng})."
    where = "above" if direction == "high" else "below"
    typical = "typical value" if math.isclose(lo, hi) else "typical range"
    return f"{feat.label} ({feat.fmt(value or 0.0)}) is {where} the {typical} ({rng})."


# ------------------------------------------------------------------------ model


class GuardianModel:
    def __init__(self, bundle: dict[str, Any], *, version: str, trained_at: str, path: Path | None):
        if bundle.get("format") != BUNDLE_FORMAT:
            raise ValueError(f"unsupported model bundle format: {bundle.get('format')!r}")
        if tuple(bundle.get("feature_names", ())) != FEATURE_NAMES:
            raise ValueError("model bundle feature list does not match this service version")
        self.bundle = bundle
        self.iforest: IsolationForest = bundle["iforest"]
        cal = bundle["calibration"]
        self._xs = np.asarray(cal["anchors_raw"], dtype=np.float64)
        self._ys = np.asarray(cal["anchors_norm"], dtype=np.float64)
        self.threshold_raw = float(cal["threshold_raw"])
        self.threshold_norm = float(cal["threshold_norm"])
        self.full_points_norm = float(cal["full_points_norm"])
        self.max_points = int(cal["max_points"])
        self.explain_stats: dict[str, dict[str, Any]] = bundle["explain_stats"]
        self.training_samples = int(bundle["training_samples"])
        self.version = version
        self.trained_at = trained_at
        self.path = path

    # -- scoring

    def raw_scores(self, X: np.ndarray) -> np.ndarray:
        """Isolation Forest anomaly score in (0, 1]; higher = more anomalous."""
        return -self.iforest.score_samples(np.asarray(X, dtype=np.float64))

    def normalise(self, raw: np.ndarray) -> np.ndarray:
        return np.clip(np.interp(raw, self._xs, self._ys), 0.0, 1.0)

    def points_for(self, norm: float, is_anomalous: bool) -> int:
        if not is_anomalous:
            return 0
        span = self.full_points_norm - self.threshold_norm
        frac = min(max((norm - self.threshold_norm) / span, 0.0), 1.0)
        return int(min(self.max_points, max(1, math.ceil(self.max_points * frac - 1e-9))))

    def analyse(self, X: np.ndarray) -> list[AnomalyResult]:
        X = np.atleast_2d(X)
        raw = self.raw_scores(X)
        norm = self.normalise(raw)
        results = []
        for r, n in zip(raw.tolist(), norm.tolist(), strict=True):
            anomalous = r > self.threshold_raw
            results.append(
                AnomalyResult(
                    raw=r,
                    score=round(n, 3),
                    is_anomalous=anomalous,
                    points=self.points_for(n, anomalous),
                )
            )
        return results

    # -- explanations

    def explain(self, values: dict[str, float | None], is_anomalous: bool) -> list[Explanation]:
        """Up to three features furthest outside the training range (5th-95th percentile).

        Ranked by how rare the value is in training (empirical tail probability),
        then by distance outside the range. Only risk-relevant directions are
        reported (e.g. an unusually *large* amount or an unusually *new*
        merchant). When the transaction is not anomalous, only features that
        are clearly out of range (rarer than 1 in 100 training payments) are
        listed.
        """
        candidates: list[tuple[float, float, int, Explanation]] = []
        for order, feat in enumerate(EXPLAIN_FEATURES):
            value = values[feat.name]
            sv = feat.to_space(0.0 if value is None else value)
            st = self.explain_stats[feat.name]
            col: np.ndarray = st["sorted"]
            lo, hi = st["p5"], st["p95"]
            scale = max(hi - lo, feat.min_scale)
            n = col.size
            if sv > hi + 1e-9 and feat.phrase_high:
                direction, phrase = "high", feat.phrase_high
                tail = (n - int(np.searchsorted(col, sv, side="left"))) / n
                distance = (sv - hi) / scale
            elif sv < lo - 1e-9 and feat.phrase_low:
                direction, phrase = "low", feat.phrase_low
                tail = int(np.searchsorted(col, sv, side="right")) / n
                distance = (lo - sv) / scale
            else:
                continue
            if not is_anomalous and tail > CLEARLY_OUT_OF_RANGE_TAIL:
                continue
            lo_nat, hi_nat = feat.from_space(lo), feat.from_space(hi)
            contributor = Contributor(
                feature=feat.name,
                value=_round(0.0 if value is None else value, feat.decimals),
                typical_range=(_round(lo_nat, feat.decimals), _round(hi_nat, feat.decimals)),
                message=_contributor_message(feat, value, lo_nat, hi_nat, direction),
            )
            topic = feat.topic
            if feat.name == "merchant_age_days" and value is None:
                # Unknown age means an unregistered payee, not a young merchant account.
                topic, phrase = "merchant", "the payee is not in the TruSpend merchant registry"
            candidates.append(
                (tail, -distance, order, Explanation(contributor, phrase, topic, tail))
            )
        candidates.sort(key=lambda c: (c[0], c[1], c[2]))
        return [c[3] for c in candidates[:MAX_CONTRIBUTORS]]

    # -- metadata

    @property
    def card(self) -> dict[str, Any]:
        card = dict(self.bundle.get("card", {}))
        card["model_version"] = self.version
        card["trained_at"] = self.trained_at
        return card


# --------------------------------------------------------------------- persistence


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def version_for(path: Path) -> str:
    return f"{SERVICE_NAME}/{SERVICE_VERSION}+iforest-{file_sha256(path)[:8]}"


def card_path_for(model_path: Path) -> Path:
    return model_path.with_name(MODEL_CARD_NAME)


def save_bundle(bundle: dict[str, Any], path: Path) -> None:
    """Write atomically so concurrent starters never see a half-written file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.", suffix=".tmp")
    os.close(fd)
    try:
        joblib.dump(bundle, tmp, compress=3)
        os.chmod(tmp, ARTEFACT_MODE)  # mkstemp creates 0600; the service user must read it
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def write_json_atomic(data: dict[str, Any], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        os.chmod(tmp, ARTEFACT_MODE)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def _trained_at_for(path: Path, version: str) -> str:
    card_path = card_path_for(path)
    try:
        card = json.loads(card_path.read_text(encoding="utf-8"))
        if card.get("model_version") == version and card.get("trained_at"):
            return str(card["trained_at"])
    except (OSError, ValueError):
        pass
    mtime = datetime.fromtimestamp(path.stat().st_mtime, tz=UTC)
    return mtime.isoformat(timespec="seconds").replace("+00:00", "Z")


def load_model(path: Path) -> GuardianModel:
    bundle = joblib.load(path)
    version = version_for(path)
    return GuardianModel(
        bundle, version=version, trained_at=_trained_at_for(path, version), path=path
    )


def load_or_train(path: Path) -> GuardianModel:
    """Load the artefact, training it first (deterministically) if it is missing."""
    if not path.exists():
        log.warning("model file %s not found; training a new model (deterministic seed)", path)
        from training.train import train  # local import: training is optional at runtime

        train(model_path=path)
    return load_model(path)
