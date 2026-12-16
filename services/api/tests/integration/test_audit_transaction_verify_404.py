import json
import os

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def test_rule_404_not_found_txn_scope():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_AUDITOR_INSTITUTION_ADMI"])

    # A well-formed id that was never created
    txn_ref = "TXN-NEVERCREATED00"

    r = httpx.get(
        f"{BASE_URL}/api/audit/transactions/{txn_ref}/verify",
        headers=headers,
    )

    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Transaction not found"
