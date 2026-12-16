import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _headers():
    return json.loads(os.environ["AT5_AUTH_HEADERS"])


def test_rule_404_not_found_grant_grant():
    # well-formed grant id that was never created
    grant_id = "GRANT-NOEXIST00"
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/withdraw-consent",
        headers=_headers(),
        json={},
    )
    assert resp.status_code == 404, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Grant not found"


def test_rule_409_conflict_grant_status_closed():
    grant_id = "GRANT-V1CZA79M"
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/withdraw-consent",
        headers=_headers(),
        json={},
    )
    assert resp.status_code == 409, resp.text
    body = resp.json()
    assert body["error"]["code"] == "CONFLICT"


def test_rule_400_bad_request_result_success():
    grant_id = "!"
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/withdraw-consent",
        headers=_headers(),
        json={},
    )
    assert resp.status_code == 400, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Request validation failed"
    assert body["error"]["code"] == "BAD_REQUEST"
