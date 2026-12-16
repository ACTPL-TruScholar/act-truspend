import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _headers_inst():
    return json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])


def test_rule_404_not_found_existing_existing():
    headers = _headers_inst()
    resp = httpx.post(
        f"{BASE_URL}/api/institution/transactions/TXN-NEVER-EXISTS-0001/review",
        headers=headers,
        json={"outcome": "REJECTED", "note": "no such txn"},
    )
    assert resp.status_code == 404, resp.text
    body = resp.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Transaction not found"


def test_rule_409_conflict_txn_status_pending():
    headers = _headers_inst()
    resp = httpx.post(
        f"{BASE_URL}/api/institution/transactions/TXN-CAB7W4PEDN/review",
        headers=headers,
        json={"outcome": "REJECTED", "note": "already rejected"},
    )
    assert resp.status_code == 409, resp.text
    body = resp.json()
    assert body["error"]["code"] == "CONFLICT"
    assert body["error"]["message"] == "This transaction is not awaiting review"


