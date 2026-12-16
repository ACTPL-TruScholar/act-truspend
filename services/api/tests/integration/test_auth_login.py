import json
import os
import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def test_rule_429_too_many_requests_entry():
    # Trigger MAX_ATTEMPTS (10) failed logins within ATTEMPT_WINDOW_MS for the same
    # username+clientKey, so entry.count >= MAX_ATTEMPTS and resetAt > now holds,
    # per src/auth/auth.js:31 / src/lib/errors.js:21. The 11th call must then hit
    # the 429 branch directly.
    username = "nonexistent_user_rate_limit_test_xyz"
    password = "wrong-password-123"

    for _ in range(10):
        httpx.post(
            f"{BASE_URL}/api/auth/login",
            json={"username": username, "password": password},
        )

    resp = httpx.post(
        f"{BASE_URL}/api/auth/login",
        json={"username": username, "password": password},
    )

    assert resp.status_code == 429
    body = resp.json()
    assert body["error"]["code"] == "TOO_MANY_REQUESTS"
    assert (
        body["error"]["message"]
        == "Too many sign-in attempts. Please wait a few minutes and try again."
    )


def test_guard_401_unauthorised_user_expected_lengt():
    # No User record the lookup finds for this username -> user is falsy,
    # so src/auth/auth.js:40 throws unauthorised -> 401 UNAUTHORISED.
    resp = httpx.post(
        f"{BASE_URL}/api/auth/login",
        json={"username": "no_such_user_ever_created_abc123", "password": "whatever-pass"},
    )
    assert resp.status_code == 401
    body = resp.json()
    assert body["error"]["code"] == "UNAUTHORISED"
    assert body["error"]["message"] == "Invalid username or password"
