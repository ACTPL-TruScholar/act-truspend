import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _json_headers():
    headers = dict(json.loads(os.environ["AT5_AUTH_HEADERS"]))
    headers["Content-Type"] = "application/json"
    return headers


def test_rule_404_not_found_grant_grant():
    headers = _json_headers()
    grant_id = "GRANT-NEVERCREATED000"
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/request",
        headers=headers,
    )
    assert resp.status_code == 404, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Grant not found"


def test_rule_409_conflict_grant_status_pending():
    headers = _json_headers()
    grant_id = "GRANT-BDKM3V5E"
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/request",
        headers=headers,
    )
    assert resp.status_code == 409, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Eligibility has already been settled for this grant"


def test_rule_400_bad_request_result_success():
    headers = _json_headers()
    grant_id = "!"
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/request",
        headers=headers,
    )
    assert resp.status_code == 400, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Request validation failed"
