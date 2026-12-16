import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _headers_institution_admin():
    return json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])


def test_success_200():
    headers = _headers_institution_admin()
    credential_id = "CRED-EPD6Q26W"

    resp = httpx.post(
        f"{BASE_URL}/api/institution/credentials/{credential_id}/revoke",
        headers=headers,
        json={"reason": "fraud detected"},
    )

    assert resp.status_code == 200, f"status={resp.status_code} body={resp.text[:500]}"
    body = resp.json()
    assert body["credential"]["status"] == "REVOKED"
    assert body["credential"]["id"] == credential_id


def test_rule_404_not_found_existing_existing():
    headers = _headers_institution_admin()
    non_existent_credential_id = "cred-does-not-exist-000001"

    resp = httpx.post(
        f"{BASE_URL}/api/institution/credentials/{non_existent_credential_id}/revoke",
        headers=headers,
        json={"reason": "no such credential"},
    )

    assert resp.status_code == 404, f"status={resp.status_code} body={resp.text[:500]}"
    body = resp.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Credential not found"
