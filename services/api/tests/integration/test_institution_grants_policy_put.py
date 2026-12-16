import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _valid_rules():
    return {
        "rules": {
            "permittedCategories": ["BOOKS"],
            "maxTransactionPaise": 5000,
            "approvalThresholdPaise": 1000,
            "categoryLimitsPaise": {},
            "approvalRequiredCategories": [],
            "merchantRule": "VERIFIED_ONLY",
            "blockedMerchantIds": [],
            "maxTransactionsPerDay": 5,
            "riskApprovalThreshold": 10,
            "riskFlagThreshold": 50,
        }
    }


def test_rule_404_not_found_grant_grant():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])
    non_existent_grant_id = "GRANT-NOPE00000"
    resp = httpx.put(
        f"{BASE_URL}/api/institution/grants/{non_existent_grant_id}/policy",
        headers=headers,
        json=_valid_rules(),
    )
    assert resp.status_code == 404
    body = resp.json()
    assert body["error"]["message"] == "Grant not found"


def test_rule_409_conflict_grant_status_closed():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])
    grant_id = "GRANT-CEGP9HMR"
    resp = httpx.put(
        f"{BASE_URL}/api/institution/grants/{grant_id}/policy",
        headers=headers,
        json=_valid_rules(),
    )
    assert resp.status_code == 409
    body = resp.json()
    assert body["error"]["code"] == "CONFLICT"


