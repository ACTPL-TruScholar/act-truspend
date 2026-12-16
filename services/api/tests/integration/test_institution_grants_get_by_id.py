import json
import os
import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def test_rule_404_not_found_grant_grant():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])
    # well-formed id that was never created
    non_existent_grant_id = "GRANT-ZZZZZZZZ"
    r = httpx.get(
        f"{BASE_URL}/api/institution/grants/{non_existent_grant_id}",
        headers=headers,
    )
    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Grant not found"
