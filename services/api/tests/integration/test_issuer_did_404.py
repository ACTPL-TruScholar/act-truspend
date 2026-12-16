import os
import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def test_rule_404_not_found_institution():
    # A well-formed id that was never created as an Institution record.
    unknown_institution_id = "000000000000000000000000"

    r = httpx.get(f"{BASE_URL}/api/issuer/{unknown_institution_id}/did.json")

    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"
