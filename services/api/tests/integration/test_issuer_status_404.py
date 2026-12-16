import os
import httpx


def test_rule_404_not_found_institution():
    base_url = os.environ["AT5_BASE_URL"]
    # A well-formed institutionId that was never created
    nonexistent_id = "000000000000000000000000"

    r = httpx.get(f"{base_url}/api/issuer/{nonexistent_id}/status/1")

    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"
