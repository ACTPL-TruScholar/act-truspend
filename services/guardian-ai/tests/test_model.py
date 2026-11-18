"""Feature extraction, calibration, explanations, training determinism and latency."""

from __future__ import annotations

import json
import math
import statistics
import time
from pathlib import Path

import numpy as np
import pytest

from app.features import FEATURE_NAMES, MINUTES_CAP, explanation_values, extract_features
from app.model import GuardianModel, card_path_for, file_sha256, load_model
from app.scoring import assess
from training.train import train

from .helpers import UNKNOWN_MERCHANT, bad_payload, normal_payload, request


def _feature(vector: np.ndarray, name: str) -> float:
    return float(vector[FEATURE_NAMES.index(name)])


def test_feature_vector_for_spec_example() -> None:
    v = extract_features(request())
    assert v.shape == (14,)
    assert _feature(v, "log_amount_rupees") == pytest.approx(math.log1p(2000))
    assert _feature(v, "amount_to_grant_ratio") == pytest.approx(0.2)
    assert _feature(v, "amount_to_available_ratio") == pytest.approx(0.2)
    hour = 10.5  # 05:00Z = 10:30 IST
    assert _feature(v, "hour_sin") == pytest.approx(math.sin(2 * math.pi * hour / 24))
    assert _feature(v, "hour_cos") == pytest.approx(math.cos(2 * math.pi * hour / 24))
    assert _feature(v, "merchant_verified") == 1.0
    assert _feature(v, "log_merchant_age_days") == pytest.approx(math.log1p(1200))
    assert _feature(v, "category_mismatch") == 0.0
    assert _feature(v, "new_merchant_for_grant") == 1.0
    assert _feature(v, "log_minutes_since_last_txn") == pytest.approx(math.log1p(MINUTES_CAP))


def test_feature_edge_cases() -> None:
    v = extract_features(
        request(
            merchant=UNKNOWN_MERCHANT,
            grant={"available_paise": 0},
            history={"minutes_since_last_txn": 99_999},
        )
    )
    assert _feature(v, "merchant_verified") == 0.0
    assert _feature(v, "log_merchant_age_days") == 0.0
    assert _feature(v, "amount_to_available_ratio") == 10.0  # capped
    assert _feature(v, "log_minutes_since_last_txn") == pytest.approx(math.log1p(MINUTES_CAP))
    assert explanation_values(request(merchant=UNKNOWN_MERCHANT))["merchant_age_days"] is None


def test_calibration_and_points(model: GuardianModel) -> None:
    raw = np.linspace(0.3, 1.0, 200)
    norm = model.normalise(raw)
    assert np.all(np.diff(norm) >= 0) and norm.min() >= 0.0 and norm.max() <= 1.0
    assert float(model.normalise(np.array([model.threshold_raw]))[0]) == pytest.approx(0.5)
    assert model.points_for(0.95, False) == 0
    assert model.points_for(0.5001, True) >= 1
    assert model.points_for(0.85, True) == 30
    assert model.points_for(1.0, True) == 30


def test_anomaly_flags_follow_threshold(model: GuardianModel) -> None:
    results = model.analyse(
        np.vstack([extract_features(request(**kw)) for kw in ({}, {"merchant": UNKNOWN_MERCHANT})])
    )
    for r in results:
        assert r.is_anomalous == (r.raw > model.threshold_raw)
        assert (r.points > 0) == r.is_anomalous


def test_contributors_empty_for_normal_and_bounded_for_risky(model: GuardianModel) -> None:
    from app.schemas import AssessRequest

    normal = assess(AssessRequest.model_validate(normal_payload()), model)
    risky = assess(AssessRequest.model_validate(bad_payload()), model)
    assert normal.anomaly.contributors == []
    assert 1 <= len(risky.anomaly.contributors) <= 3
    assert len({c.feature for c in risky.anomaly.contributors}) == len(risky.anomaly.contributors)


def test_training_is_deterministic(model: GuardianModel, tmp_path: Path) -> None:
    """Retraining from scratch yields a byte-identical artefact, hence the same version."""
    other = tmp_path / "guardian_iforest.joblib"
    card = train(model_path=other)
    assert file_sha256(other) == file_sha256(model.path)
    assert card["model_version"] == model.version
    written = json.loads(card_path_for(other).read_text(encoding="utf-8"))
    assert written["model_version"] == model.version
    assert load_model(other).version == model.version


def test_inference_latency(model: GuardianModel) -> None:
    from app.schemas import AssessRequest

    req = AssessRequest.model_validate(bad_payload())
    assess(req, model)
    timings = []
    for _ in range(50):
        started = time.perf_counter()
        assess(req, model)
        timings.append((time.perf_counter() - started) * 1000)
    assert statistics.median(timings) < 20.0, timings


def test_artefacts_are_readable_by_other_users(model: GuardianModel) -> None:
    """The Docker image trains as root and serves as a non-root user."""
    for path in (model.path, card_path_for(model.path)):
        assert path.stat().st_mode & 0o777 == 0o644, path
