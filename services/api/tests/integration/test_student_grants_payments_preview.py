import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _headers():
    return json.loads(os.environ["AT5_AUTH_HEADERS"])


def test_rule_400_bad_request_result_success():
    grant_id = "GRANT-1S0M8RVA"  # owned by default student, PENDING_ELIGIBILITY

    # missing merchantVpa
    resp1 = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/payments/preview",
        headers=_headers(),
        json={"amountPaise": 500, "category": "BOOKS"},
    )
    assert resp1.status_code == 400, resp1.text
    body1 = resp1.json()
    assert body1["error"]["code"] == "BAD_REQUEST"

    # missing amountPaise
    resp2 = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/payments/preview",
        headers=_headers(),
        json={"merchantVpa": "merchant@bank", "category": "BOOKS"},
    )
    assert resp2.status_code == 400, resp2.text
    body2 = resp2.json()
    assert body2["error"]["code"] == "BAD_REQUEST"

    # missing category
    resp3 = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/payments/preview",
        headers=_headers(),
        json={"merchantVpa": "merchant@bank", "amountPaise": 500},
    )
    assert resp3.status_code == 400, resp3.text
    body3 = resp3.json()
    assert body3["error"]["code"] == "BAD_REQUEST"


def test_rule_404_not_found_grant_grant():
    missing_grant_id = "GRANT-ZZZZZZZZ"

    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{missing_grant_id}/payments/preview",
        headers=_headers(),
        json={
            "merchantVpa": "merchant@bank",
            "amountPaise": 500,
            "category": "BOOKS",
        },
    )
    assert resp.status_code == 404, resp.text
    body = resp.json()
    assert body["error"]["code"] == "NOT_FOUND"
