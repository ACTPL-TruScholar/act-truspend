import json
import os
import uuid

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _headers_institution_admin():
    return json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])


def test_rule_404_not_found_grant_grant():
    headers = _headers_institution_admin()
    fake_grant_id = f"GRANT-{uuid.uuid4().hex[:8].upper()}"
    resp = httpx.post(
        f"{BASE_URL}/api/institution/grants/{fake_grant_id}/status",
        headers=headers,
        json={"status": "SUSPENDED", "reason": "test reason"},
    )
    assert resp.status_code == 404, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Grant not found"




def test_rule_409_conflict_status_active_grant():
    headers = _headers_institution_admin()
    grant_id = "GRANT-M560NDHY"
    resp = httpx.post(
        f"{BASE_URL}/api/institution/grants/{grant_id}/status",
        headers=headers,
        json={"status": "ACTIVE", "reason": "resume grant test"},
    )
    assert resp.status_code == 409, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Only a suspended grant can be resumed"


