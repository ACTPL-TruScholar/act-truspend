import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def test_rule_404_not_found_grant_grant():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS"])
    # A well-formed grant id that was never created.
    grant_id = "GRANT-ZZZZZZ99"
    r = httpx.get(f"{BASE_URL}/api/student/grants/{grant_id}", headers=headers)
    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Grant not found"


def test_rule_400_bad_request_result_success():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS"])
    r = httpx.get(f"{BASE_URL}/api/student/grants/!", headers=headers)
    assert r.status_code == 400
    body = r.json()
    assert body["error"]["code"] == "BAD_REQUEST"
    assert body["error"]["message"] == "Request validation failed"
