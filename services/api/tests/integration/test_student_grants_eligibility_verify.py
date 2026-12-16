import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _headers():
    return json.loads(os.environ["AT5_AUTH_HEADERS"])


def _valid_body(challenge_id="abcDEF123", terms_hash=None):
    if terms_hash is None:
        terms_hash = "a" * 64
    return {
        "challengeId": challenge_id,
        "presentation": "0123456789abcdef",
        "consentAccepted": True,
        "termsHash": terms_hash,
    }


def _fresh_challenge(headers, grant_id):
    """Request a fresh eligibility challenge for the grant through the app's API,
    since the pre-stored challenge fixture may already have been consumed."""
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/request",
        headers=headers,
        json={},
    )
    return resp




def test_rule_400_bad_request_result_success():
    headers = _headers()
    grant_id = "GRANT-HX3XS1TC"

    full_body = _valid_body(challenge_id="someChallenge123")

    for missing_field in ["challengeId", "presentation", "consentAccepted", "termsHash"]:
        body = dict(full_body)
        del body[missing_field]
        resp = httpx.post(
            f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/verify",
            headers=headers,
            json=body,
        )
        assert resp.status_code == 400, (
            f"missing_field={missing_field} status={resp.status_code} body={resp.text[:500]}"
        )
        data = resp.json()
        assert data["error"]["code"] == "BAD_REQUEST"


def test_rule_404_not_found_grant_grant():
    headers = _headers()
    grant_id = "GRANT-NONEXISTENT00001"

    body = _valid_body()
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/verify",
        headers=headers,
        json=body,
    )
    assert resp.status_code == 404, f"status={resp.status_code} body={resp.text[:500]}"
    data = resp.json()
    assert data["error"]["code"] == "NOT_FOUND"
    assert data["error"]["message"] == "Grant not found"


def test_rule_409_conflict_grant_status_pending():
    headers = _headers()
    grant_id = "GRANT-GDZAN7XT"
    challenge_id = "6b2293515298a2cab65eceb3"

    body = _valid_body(challenge_id=challenge_id)
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/verify",
        headers=headers,
        json=body,
    )
    assert resp.status_code == 409, f"status={resp.status_code} body={resp.text[:500]}"
    data = resp.json()
    assert data["error"]["code"] == "CONFLICT"
    assert data["error"]["message"] == "Eligibility has already been settled for this grant"


def test_rule_422_challenge_invalid_challenge_chal():
    headers = _headers()
    grant_id = "GRANT-HX3XS1TC"

    body = _valid_body(challenge_id="nonexistentChallenge99")
    resp = httpx.post(
        f"{BASE_URL}/api/student/grants/{grant_id}/eligibility/verify",
        headers=headers,
        json=body,
    )
    assert resp.status_code == 422, f"status={resp.status_code} body={resp.text[:500]}"
    data = resp.json()
    assert data["error"]["code"] == "CHALLENGE_INVALID"
    assert (
        data["error"]["message"]
        == "This verification request has expired or was already used. Please start again."
    )
