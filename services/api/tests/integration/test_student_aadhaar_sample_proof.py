import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def test_rule_400_bad_request_result_success():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_STUDENT"]) if "AT5_AUTH_HEADERS_STUDENT" in os.environ else json.loads(os.environ["AT5_AUTH_HEADERS"])
    # Invalid enum value for scenario triggers the validator's !result.success branch (src/lib/errors.js:15)
    resp = httpx.post(
        f"{BASE_URL}/api/student/aadhaar/sample-proof",
        headers=headers,
        json={"scenario": "NOT_A_VALID_SCENARIO"},
    )
    assert resp.status_code == 400, f"expected 400, got {resp.status_code}: {resp.text[:500]}"
    body = resp.json()
    assert body["error"]["code"] == "BAD_REQUEST"
