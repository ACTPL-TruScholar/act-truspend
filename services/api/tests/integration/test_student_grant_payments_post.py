import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _headers():
    return json.loads(os.environ["AT5_AUTH_HEADERS"])


def test_rule_400_bad_request_result_success():
    headers = _headers()
    grant_id = "GRANT-1S0M8RVA"  # owned by default account

    # without merchantVpa
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/payments",
        headers=headers,
        json={"amountPaise": 500, "category": "ONLINE_COURSE"},
    )
    assert resp.status_code == 400, resp.text
    body = resp.json()
    assert body["error"]["code"] == "BAD_REQUEST"
    assert body["error"]["message"] == "Request validation failed"

    # without amountPaise
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/payments",
        headers=headers,
        json={"merchantVpa": "student@bank", "category": "ONLINE_COURSE"},
    )
    assert resp.status_code == 400, resp.text
    body = resp.json()
    assert body["error"]["code"] == "BAD_REQUEST"
    assert body["error"]["message"] == "Request validation failed"

    # without category
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/payments",
        headers=headers,
        json={"merchantVpa": "student@bank", "amountPaise": 500},
    )
    assert resp.status_code == 400, resp.text
    body = resp.json()
    assert body["error"]["code"] == "BAD_REQUEST"
    assert body["error"]["message"] == "Request validation failed"


def test_rule_404_not_found_grant_grant():
    headers = _headers()
    # a well-formed grant id that was never created
    grant_id = "GRANT-NEVERCREATED1"

    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/payments",
        headers=headers,
        json={
            "merchantVpa": "student@bank",
            "amountPaise": 500,
            "category": "ONLINE_COURSE",
        },
    )
    assert resp.status_code == 404, resp.text
    body = resp.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Grant not found"
