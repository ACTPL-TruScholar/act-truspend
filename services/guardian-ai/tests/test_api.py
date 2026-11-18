"""HTTP contract tests for POST /v1/assess, GET /health and GET /v1/model."""

from __future__ import annotations

import re

import pytest
from fastapi.testclient import TestClient

from app.schemas import SPEC_EXAMPLE_REQUEST

from .helpers import UNKNOWN_MERCHANT, bad_payload, normal_payload, payload

VERSION_RE = re.compile(r"^guardian-ai/0\.1\.0\+iforest-[0-9a-f]{8}$")
ASSESSED_AT_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$")
TOP_KEYS = {
    "txn_ref",
    "risk_score",
    "risk_level",
    "signals",
    "anomaly",
    "summary",
    "model_version",
    "assessed_at",
}
ANOMALY_KEYS = {"score", "is_anomalous", "points", "contributors"}
SIGNAL_KEYS = {"code", "severity", "points", "message"}
CONTRIBUTOR_KEYS = {"feature", "value", "typical_range", "message"}
AMOUNT_FEATURES = {"amount_rupees", "amount_to_grant_ratio", "amount_to_available_ratio"}


def _assert_shape(body: dict) -> None:
    assert set(body) == TOP_KEYS
    assert isinstance(body["txn_ref"], str)
    assert isinstance(body["risk_score"], int) and 0 <= body["risk_score"] <= 100
    assert body["risk_level"] in {"LOW", "MEDIUM", "HIGH"}
    assert isinstance(body["summary"], str) and body["summary"]
    assert VERSION_RE.match(body["model_version"])
    assert ASSESSED_AT_RE.match(body["assessed_at"])
    assert set(body["anomaly"]) == ANOMALY_KEYS
    anomaly = body["anomaly"]
    assert isinstance(anomaly["score"], float) and 0.0 <= anomaly["score"] <= 1.0
    assert isinstance(anomaly["is_anomalous"], bool)
    assert isinstance(anomaly["points"], int) and 0 <= anomaly["points"] <= 30
    assert len(anomaly["contributors"]) <= 3
    for signal in body["signals"]:
        assert set(signal) == SIGNAL_KEYS
        assert signal["severity"] in {"LOW", "MEDIUM", "HIGH"}
    for contributor in anomaly["contributors"]:
        assert set(contributor) == CONTRIBUTOR_KEYS
        assert isinstance(contributor["value"], float)
        assert len(contributor["typical_range"]) == 2
    expected = min(100, sum(s["points"] for s in body["signals"]) + anomaly["points"])
    assert body["risk_score"] == expected


def test_spec_example_request(client: TestClient) -> None:
    response = client.post("/v1/assess", json=SPEC_EXAMPLE_REQUEST)
    assert response.status_code == 200
    body = response.json()
    _assert_shape(body)
    assert body["txn_ref"] == "TXN-4H8W2K1P"
    assert body["signals"] == []
    assert body["risk_level"] == "LOW"
    assert body["anomaly"]["is_anomalous"] is False
    assert body["anomaly"]["contributors"] == []
    assert body["summary"] == "Low risk: verified education merchant and typical payment pattern."


def test_normal_transaction_is_low(client: TestClient) -> None:
    body = client.post("/v1/assess", json=normal_payload()).json()
    _assert_shape(body)
    assert body["risk_level"] == "LOW"
    assert body["risk_score"] < 30
    assert body["signals"] == []
    assert body["anomaly"]["points"] == 0
    assert body["anomaly"]["contributors"] == []


def test_risky_transaction_is_high_with_sensible_contributors(client: TestClient) -> None:
    body = client.post("/v1/assess", json=bad_payload()).json()
    _assert_shape(body)
    assert body["risk_level"] == "HIGH"
    codes = [s["code"] for s in body["signals"]]
    assert codes[0] == "UNKNOWN_MERCHANT"
    assert {
        "UNKNOWN_MERCHANT",
        "HIGH_AMOUNT_RATIO",
        "DRAINS_BALANCE",
        "ODD_HOUR",
        "HIGH_VELOCITY",
    } <= set(codes)
    anomaly = body["anomaly"]
    assert anomaly["is_anomalous"] is True and anomaly["points"] > 0
    contributors = anomaly["contributors"]
    assert 1 <= len(contributors) <= 3
    assert AMOUNT_FEATURES & {c["feature"] for c in contributors}
    for c in contributors:
        lo, hi = c["typical_range"]
        if c["feature"] != "ist_hour":
            assert c["value"] < lo or c["value"] > hi, c  # genuinely outside the range shown
        assert c["message"].endswith(".")
    ratio = next((c for c in contributors if c["feature"] == "amount_to_grant_ratio"), None)
    if ratio is not None:
        assert ratio["value"] == pytest.approx(0.95)
    assert body["summary"].startswith(
        "High risk: the payee is not in the TruSpend merchant registry"
    )


def test_same_input_same_output(client: TestClient) -> None:
    for request in (SPEC_EXAMPLE_REQUEST, bad_payload()):
        first = client.post("/v1/assess", json=request).json()
        second = client.post("/v1/assess", json=request).json()
        first.pop("assessed_at")
        second.pop("assessed_at")
        assert first == second


def _without(data: dict, section: str, key: str) -> dict:
    data[section].pop(key)
    return data


@pytest.mark.parametrize(
    "body",
    [
        pytest.param(payload(student_name="X"), id="extra-top-level-field"),
        pytest.param(payload(merchant={"vpa": "x@upi"}), id="extra-merchant-field"),
        pytest.param(payload(history={"notes": "x"}), id="extra-history-field"),
        pytest.param(payload(amount_paise=-1), id="negative-amount"),
        pytest.param(payload(amount_paise=2000.5), id="fractional-amount"),
        pytest.param(payload(amount_paise="200000"), id="string-amount"),
        pytest.param(payload(amount_paise=True), id="boolean-amount"),
        pytest.param(payload(grant={"available_paise": -5}), id="negative-available"),
        pytest.param(payload(grant={"total_paise": 0, "available_paise": 0}), id="zero-total"),
        pytest.param(payload(declared_category="GROCERIES"), id="bad-declared-category"),
        pytest.param(payload(declared_category="ELECTRONICS"), id="non-grant-declared-category"),
        pytest.param(payload(merchant={"category": "CASINO"}), id="bad-merchant-category"),
        pytest.param(
            payload(grant={"permitted_categories": ["ONLINE_COURSE", "FOOD"]}), id="bad-permitted"
        ),
        pytest.param(payload(merchant={"verified": "true"}), id="string-boolean"),
        pytest.param(payload(merchant={"mcc": "82X9"}), id="bad-mcc"),
        pytest.param(payload(history={"txn_count_24h": -1}), id="negative-count"),
        pytest.param(payload(history={"txn_count_24h": 1.5}), id="fractional-count"),
        pytest.param(payload(timestamp="2026-10-05T05:00:00"), id="naive-timestamp"),
        pytest.param(payload(timestamp=1791090000), id="numeric-timestamp"),
        pytest.param(_without(payload(), "history", "minutes_since_last_txn"), id="missing-field"),
        pytest.param(
            payload(merchant={**UNKNOWN_MERCHANT, "verified": True}), id="unknown-but-verified"
        ),
        pytest.param(payload(merchant={**UNKNOWN_MERCHANT, "mcc": "8299"}), id="unknown-with-mcc"),
        pytest.param(payload(grant={"available_paise": 1_000_001}), id="available-above-total"),
        pytest.param(payload(history={"txn_count_24h": 3, "txn_count_7d": 2}), id="7d-below-24h"),
        pytest.param(payload(txn_ref="TXN 1\nINJECT"), id="unsafe-txn-ref"),
    ],
)
def test_schema_violations_return_422(client: TestClient, body: dict) -> None:
    response = client.post("/v1/assess", json=body)
    assert response.status_code == 422, response.text
    assert "detail" in response.json()


def test_health(client: TestClient) -> None:
    body = client.get("/health").json()
    assert set(body) == {"status", "model_version", "trained_at", "training_samples"}
    assert body["status"] == "ok"
    assert VERSION_RE.match(body["model_version"])
    assert body["training_samples"] == 5000
    assert body["trained_at"]


def test_model_card(client: TestClient) -> None:
    card = client.get("/v1/model").json()
    assert card["model_version"] == client.get("/health").json()["model_version"]
    assert len(card["features"]) == 14
    assert card["training_data"]["synthetic"] is True
    assert card["training_data"]["samples"] == 5000
    for key in ("combined_risk_score", "anomaly_model_only"):
        metrics = card["evaluation"][key]
        for name in ("precision", "recall", "f1", "roc_auc"):
            assert 0.0 <= metrics[name] <= 1.0
    assert card["thresholds"]["anomaly_threshold_percentile"] == 95.0
    assert card["limitations"]


def test_no_request_body_in_logs(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    import logging

    logger = logging.getLogger("guardian_ai")
    logger.addHandler(caplog.handler)
    try:
        with caplog.at_level(logging.DEBUG, logger="guardian_ai"):
            client.post("/v1/assess", json=bad_payload())
    finally:
        logger.removeHandler(caplog.handler)
    text = caplog.text
    assert "txn_ref=TXN-RISKY001" in text and "risk_level=HIGH" in text and "latency_ms=" in text
    assert "950000" not in text and "amount" not in text and "merchant" not in text
