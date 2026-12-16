import json
import os
import uuid

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _valid_rules():
    return {
        "permittedCategories": ["ONLINE_COURSE"],
        "maxTransactionPaise": 5000,
        "approvalThresholdPaise": 2000,
        "categoryLimitsPaise": {},
        "approvalRequiredCategories": [],
        "merchantRule": "VERIFIED_ONLY",
        "blockedMerchantIds": [],
        "maxTransactionsPerDay": 5,
        "riskApprovalThreshold": 10,
        "riskFlagThreshold": 50,
    }


def test_rule_404_not_found_student_student():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])
    payload = {
        "studentId": "no-such-student-well-formed-id",
        "programName": "program-test-404-student",
        "amountPaise": 20000,
        "validityMonths": 6,
        "rules": _valid_rules(),
    }
    resp = httpx.post(f"{BASE_URL}/api/institution/grants", json=payload, headers=headers)
    assert resp.status_code == 404
    body = resp.json()
    assert body["error"]["message"] == "Student not found"


def test_rule_409_conflict_duplicate():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])

    # Use an existing student owned by the institution admin.
    student_id = "at5seed38f00b1"
    program_name = f"dup-program-at5-{uuid.uuid4().hex[:12]}"

    first_payload = {
        "studentId": student_id,
        "programName": program_name,
        "amountPaise": 20000,
        "validityMonths": 6,
        "rules": _valid_rules(),
    }
    first_resp = httpx.post(f"{BASE_URL}/api/institution/grants", json=first_payload, headers=headers)
    assert first_resp.status_code == 201
    first_body = first_resp.json()
    assert first_body["grant"]["programName"] == program_name

    second_payload = {
        "studentId": student_id,
        "programName": program_name,
        "amountPaise": 30000,
        "validityMonths": 6,
        "rules": _valid_rules(),
    }
    second_resp = httpx.post(f"{BASE_URL}/api/institution/grants", json=second_payload, headers=headers)
    assert second_resp.status_code == 409
    second_body = second_resp.json()
    assert second_body["error"]["code"] == "CONFLICT"
