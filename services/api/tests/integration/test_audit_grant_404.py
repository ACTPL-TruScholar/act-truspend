import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def test_rule_404_not_found_grant_scope():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_AUDITOR_INSTITUTION_ADMI"])

    # A well-formed grant id that was never created.
    nonexistent_grant_id = "GRANT-ZZZZ0000"

    r = httpx.get(
        f"{BASE_URL}/api/audit/grants/{nonexistent_grant_id}",
        headers=headers,
    )

    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Grant not found"
