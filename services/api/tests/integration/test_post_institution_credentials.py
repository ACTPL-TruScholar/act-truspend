import json
import os
import uuid

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _institution_admin_headers():
    return json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])


def test_rule_404_not_found_student_student():
    headers = _institution_admin_headers()
    # well-formed id matching pattern ^[A-Za-z0-9_-]{3,64}$ that was never created
    fake_student_id = "nonexistent-student-" + uuid.uuid4().hex[:8]

    resp = httpx.post(
        f"{BASE_URL}/api/institution/credentials",
        headers=headers,
        json={"studentId": fake_student_id},
    )

    assert resp.status_code == 404, resp.text
    body = resp.json()
    assert body["error"]["message"] == "Student not found"




