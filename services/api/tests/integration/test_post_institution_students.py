import json
import os
import random
import string
import datetime

import httpx

BASE_URL = os.environ["AT5_BASE_URL"]


def _rand(prefix="X", n=10):
    return prefix + "".join(random.choices(string.ascii_uppercase + string.digits, k=n))


def _valid_student_payload(**overrides):
    sid = _rand("STU")
    payload = {
        "studentId": sid,
        "givenName": "Jane",
        "familyName": "Doe",
        "email": f"{sid.lower()}@example.com",
        "dateOfBirth": "1995-05-05",
        "programme": "Computer Science",
        "department": "CS",
        "yearOfStudy": 2,
        "enrolmentFrom": "2026-01-01",
        "enrolmentUntil": "2027-01-01",
        "enrolmentStatus": "ACTIVE",
        "learningGrantEligible": True,
        "scholarshipCategory": "General",
        "username": _rand("user").lower(),
        "password": "SuperSecret123",
    }
    payload.update(overrides)
    return payload


def test_rule_409_conflict_this_d_store():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])
    # Use an already-registered studentId from run fixtures.
    payload = _valid_student_payload(studentId="at5seed38f00b1")
    resp = httpx.post(f"{BASE_URL}/api/institution/students", json=payload, headers=headers)
    assert resp.status_code == 409, resp.text
    body = resp.json()
    assert body["error"]["message"] == "This student ID is already registered"


def test_rule_409_conflict_this_d_store_2():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])
    # First create a student with a known username.
    username = _rand("dupuser").lower()
    first_payload = _valid_student_payload(username=username)
    resp1 = httpx.post(f"{BASE_URL}/api/institution/students", json=first_payload, headers=headers)
    assert resp1.status_code == 201, resp1.text

    # Now attempt to create another student with the same username (different studentId/email).
    second_payload = _valid_student_payload(username=username)
    resp2 = httpx.post(f"{BASE_URL}/api/institution/students", json=second_payload, headers=headers)
    assert resp2.status_code == 409, resp2.text
    body = resp2.json()
    assert body["error"]["message"] == "This login username is already taken"


def test_rule_409_conflict_this_d_store_3():
    headers = json.loads(os.environ["AT5_AUTH_HEADERS_INSTITUTION_ADMIN"])
    # First create a student with a known email.
    email = f"{_rand('dupemail').lower()}@example.com"
    first_payload = _valid_student_payload(email=email)
    resp1 = httpx.post(f"{BASE_URL}/api/institution/students", json=first_payload, headers=headers)
    assert resp1.status_code == 201, resp1.text

    # Now attempt to create another student with the same email (different studentId/username).
    second_payload = _valid_student_payload(email=email)
    resp2 = httpx.post(f"{BASE_URL}/api/institution/students", json=second_payload, headers=headers)
    assert resp2.status_code == 409, resp2.text
    body = resp2.json()
    assert body["error"]["message"] == "This email is already registered at your institution"


