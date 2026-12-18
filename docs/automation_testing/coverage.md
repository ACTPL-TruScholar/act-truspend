# Coverage

157 business rule(s) and 39 endpoint(s); 49 of 196 rows have a test result. Rule ids (BR-xx) are defined in [knowledge_base/02-modules](knowledge_base/README.md); test case ids (TC-n) are in [test-cases.md](test-cases.md); SR-n is a behaviour test of the run.

| BR or endpoint id | AT test case ids | Result | Not tested: why | Repo's own test |
|---|---|---|---|---|
| BR-001 | SR-22 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-002 | SR-24 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-003 | SR-28 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-004 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-005 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-006 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-007 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-008 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-009 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-010 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-011 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-012 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-013 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-014 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-015 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-016 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-017 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-018 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-019 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-020 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-021 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-022 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-023 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-024 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-025 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-026 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-027 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-028 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-029 | SR-32 | not tested | tested — dropped (flaky or read off the code): the expectation was read off the implementation (src/routes/middleware.js:17-25) — code cannot prove itself wrong | mapped in Phase B |
| BR-030 | SR-33 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-031 | SR-34 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-032 | SR-37 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-033 | SR-38 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-034 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-035 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-036 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-037 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-038 | SR-39 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-039 | SR-40 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-040 | SR-41 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-041 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-042 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-043 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-044 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-045 | SR-43 | not tested | not tested — budget: not covered: scenario limit (100) | mapped in Phase B |
| BR-046 | SR-44 | not tested | not tested — budget: not covered: scenario limit (100) | mapped in Phase B |
| BR-047 | SR-45 | not tested | not tested — budget: not covered: scenario limit (100) | mapped in Phase B |
| BR-048 | SR-47 | not tested | not tested — budget: not covered: scenario limit (100) | mapped in Phase B |
| BR-049 | SR-48 | not tested | not tested — budget: not covered: scenario limit (100) | mapped in Phase B |
| BR-050 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-051 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-052 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-053 | SR-49 | tested — upheld (own endpoint called, value checked) | — | mapped in Phase B |
| BR-054 | SR-51 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-055 | SR-56 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-056 | SR-58 | not tested | test_error: test_error: setup — its set-up request POST /api/institution/students answered 400 at line 40, before it checked GET /api/institution/grants, GET /api/institution/grants/{grantId} — the test never reached the claim, so the failure shows nothing about it | mapped in Phase B |
| BR-057 | SR-59 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-058 | SR-65 | not tested | tested — dropped (flaky or read off the code): the expectation was read off the implementation (src/routes/institution.js:25) — code cannot prove itself wrong | mapped in Phase B |
| BR-059 | SR-66 | partly tested — kept as a regression test; the claim is not fully shown | — | mapped in Phase B |
| BR-060 | SR-70 | partly tested — kept as a regression test; the claim is not fully shown | — | mapped in Phase B |
| BR-061 | SR-72 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-062 | SR-73 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-063 | SR-74 | tested — upheld (own endpoint called, value checked) | — | mapped in Phase B |
| BR-064 | SR-76 | not tested | tested — dropped (flaky or read off the code): not kept: it does not assert its own claim's value — the claim limits what a caller reaches to its own scope, and the test never sends a request as a caller of another scope (the run gives tests no other tenant's credential), so the scoping is not shown | mapped in Phase B |
| BR-065 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-066 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-067 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-068 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-069 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-070 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-071 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-072 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-073 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-074 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-075 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-076 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-077 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-078 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-079 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-080 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-081 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-082 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-083 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-084 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-085 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-086 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-087 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-088 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-089 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-090 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-091 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-092 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-093 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-094 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-095 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-096 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-097 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-098 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-099 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-100 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-101 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-102 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-103 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-104 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-105 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-106 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-107 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-108 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-109 | SR-79 | not tested | not tested — budget: not covered: scenario limit (100) | mapped in Phase B |
| BR-110 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-111 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-112 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-113 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-114 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-115 | SR-84 | partly tested — kept as a regression test; the claim is not fully shown | — | mapped in Phase B |
| BR-116 | SR-85 | not tested | tested — dropped (flaky or read off the code): the expectation was read off the implementation (src/services/grants.js:272-276) — code cannot prove itself wrong | mapped in Phase B |
| BR-117 | SR-86 | partly tested — kept as a regression test; the claim is not fully shown | — | mapped in Phase B |
| BR-118 | SR-87 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-119 | SR-88 | not tested | not tested — the test did not check what the scenario describes: not tested — it never called POST /api/student/grants/{grantId}/eligibility/identity (its requests went to other endpoints) | mapped in Phase B |
| BR-120 | SR-89 | not tested | not tested — the test did not check what the scenario describes: not tested — test_student_eligibility_terms_hash_must_match: asserts only a type check, a length check, an inequality (it matches no value the run knows), checks an error answer only. Rewrite each so it asserts the value of its own case. What counts as the value of a case: a SUCCESS test compares a field of the success answer with a value the test knows independently — a value of a record it created, read back through ANOTHER request; the state the code sets (a status after a transition); a value computed from inputs it set; a literal the code chooses by the case. It does NOT count: key presence, `is not None`, a length or a type, a content type or a token's shape, the same answer echoing what that request sent (an id from its URL, a field of its body), a constant every success carries whatever the input, or a consistency check between answers (two reads agreeing, a value recomputed from the same answer) — compare with a value the run itself made or set. An ERROR test asserts its status AND the error code or message of this case's own branch (the message too when another branch shares the code), on a request that reaches THAT branch. | mapped in Phase B |
| BR-121 | SR-90 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-122 | SR-91 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-123 | SR-92 | partly tested — kept as a regression test; the claim is not fully shown | — | mapped in Phase B |
| BR-124 | SR-93 | not tested | tested — dropped (flaky or read off the code): the expectation was read off the implementation (src/services/payments.js:177-179) — code cannot prove itself wrong | mapped in Phase B |
| BR-125 | SR-95 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-126 | SR-99 | not tested | not tested — the test did not check what the scenario describes: not tested — test_student_wallet_audience_must_match: asserts only checks an error answer only, an inequality (it matches no value the run knows). Rewrite each so it asserts the value of its own case. What counts as the value of a case: a SUCCESS test compares a field of the success answer with a value the test knows independently — a value of a record it created, read back through ANOTHER request; the state the code sets (a status after a transition); a value computed from inputs it set; a literal the code chooses by the case. It does NOT count: key presence, `is not None`, a length or a type, a content type or a token's shape, the same answer echoing what that request sent (an id from its URL, a field of its body), a constant every success carries whatever the input, or a consistency check between answers (two reads agreeing, a value recomputed from the same answer) — compare with a value the run itself made or set. An ERROR test asserts its status AND the error code or message of this case's own branch (the message too when another branch shares the code), on a request that reaches THAT branch. | mapped in Phase B |
| BR-127 | SR-100 | tested — upheld (own endpoint called, value checked) | — | mapped in Phase B |
| BR-128 | SR-101 | not tested | not tested — budget: the writer budget was reached | mapped in Phase B |
| BR-129 | SR-102 | tested — upheld (own endpoint called, value checked) | — | mapped in Phase B |
| BR-130 | SR-103 | tested — upheld (own endpoint called, value checked) | — | mapped in Phase B |
| BR-131 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-132 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-133 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-134 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-135 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-136 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-137 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-138 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-139 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-140 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-141 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-142 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-143 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-144 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-145 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-146 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-147 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-148 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-149 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-150 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-151 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-152 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-153 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-154 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-155 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-156 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| BR-157 | — | not tested | no behaviour test was planned for this rule | mapped in Phase B |
| GET /api/audit/blocks | TC-1, TC-2, TC-3, TC-4 | 4 passed | — | mapped in Phase B |
| GET /api/audit/events | TC-5, TC-6, TC-7, TC-8 | 4 passed | — | mapped in Phase B |
| GET /api/audit/grants/{grantId} | TC-9, TC-10, TC-11, TC-12, TC-13 | 5 passed | — | mapped in Phase B |
| GET /api/audit/integrity | TC-14, TC-15, TC-16 | 3 passed | — | mapped in Phase B |
| GET /api/audit/summary | TC-17, TC-18, TC-19 | 3 passed | — | mapped in Phase B |
| GET /api/audit/transactions/{txnRef}/verify | TC-20, TC-21, TC-22, TC-23, TC-24 | 5 passed | — | mapped in Phase B |
| GET /api/auth/me | TC-25, TC-26 | 2 passed | — | mapped in Phase B |
| GET /api/health | TC-27 | 1 passed | — | mapped in Phase B |
| GET /api/institution/credentials | TC-28, TC-29, TC-30, TC-31 | 3 passed, 1 not run | — | mapped in Phase B |
| GET /api/institution/grants | TC-32, TC-33, TC-34, TC-35 | 3 passed, 1 not run | — | mapped in Phase B |
| GET /api/institution/grants/{grantId} | TC-36, TC-37, TC-38, TC-39, TC-40 | 5 passed | — | mapped in Phase B |
| GET /api/institution/overview | TC-41, TC-42, TC-43, TC-44 | 3 passed, 1 not run | — | mapped in Phase B |
| GET /api/institution/reviews | TC-45, TC-46, TC-47, TC-48 | 3 passed, 1 not run | — | mapped in Phase B |
| GET /api/institution/students | TC-49, TC-50, TC-51, TC-52 | 3 passed, 1 not run | — | mapped in Phase B |
| GET /api/institution/transactions | TC-53, TC-54, TC-55, TC-56 | 3 passed, 1 not run | — | mapped in Phase B |
| GET /api/issuer/{institutionId}/did.json | TC-57, TC-58 | 2 passed | — | mapped in Phase B |
| GET /api/issuer/{institutionId}/status/1 | TC-59, TC-60, TC-61 | 3 passed | — | mapped in Phase B |
| GET /api/merchants | TC-62, TC-63, TC-64 | 2 passed, 1 not run | — | mapped in Phase B |
| GET /api/meta | TC-65, TC-66, TC-67 | 2 passed, 1 not run | — | mapped in Phase B |
| GET /api/student/grants/{grantId} | TC-68, TC-69, TC-70, TC-71, TC-72, TC-73 | 6 passed | — | mapped in Phase B |
| GET /api/student/overview | TC-74, TC-75, TC-76, TC-77, TC-78 | 4 passed, 1 not run | — | mapped in Phase B |
| POST /api/auth/login | TC-79, TC-80, TC-81, TC-82 | 4 passed | — | mapped in Phase B |
| POST /api/auth/logout | TC-83 | 1 passed | — | mapped in Phase B |
| POST /api/dev/reset | TC-84, TC-85, TC-86, TC-87 | 2 passed, 2 not run | — | mapped in Phase B |
| POST /api/institution/credentials | TC-88, TC-89, TC-90, TC-91, TC-92, TC-93 | 4 passed, 2 not run | — | mapped in Phase B |
| POST /api/institution/credentials/{credentialId}/revoke | TC-94, TC-95, TC-96, TC-97, TC-98 | 3 passed, 1 set-up fault, 1 not run | — | mapped in Phase B |
| POST /api/institution/grants | TC-99, TC-100, TC-101, TC-102, TC-103, TC-104 | 5 passed, 1 not run | — | mapped in Phase B |
| POST /api/institution/grants/{grantId}/status | TC-105, TC-106, TC-107, TC-108, TC-109, TC-110 | 5 passed, 1 set-up fault | — | mapped in Phase B |
| POST /api/institution/students | TC-111, TC-112, TC-113, TC-114, TC-115, TC-116 | 4 passed, 1 set-up fault, 1 not run | — | mapped in Phase B |
| POST /api/institution/transactions/{txnRef}/review | TC-117, TC-118, TC-119, TC-120, TC-121, TC-122, TC-123 | 5 passed, 1 set-up fault, 1 not run | — | mapped in Phase B |
| POST /api/student/aadhaar/sample-proof | TC-124, TC-125, TC-126, TC-127, TC-128 | 5 passed | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/eligibility/identity | TC-129, TC-130, TC-131, TC-132, TC-133, TC-134, TC-135, TC-136 | 6 passed, 1 failed, 1 set-up fault | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/eligibility/request | TC-137, TC-138, TC-139, TC-140, TC-141, TC-142 | 6 passed | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/eligibility/verify | TC-143, TC-144, TC-145, TC-146, TC-147, TC-148, TC-149, TC-150 | 7 passed, 1 set-up fault | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/payments | TC-151, TC-152, TC-153, TC-154, TC-155, TC-156, TC-157 | 6 passed, 1 not run | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/payments/preview | TC-158, TC-159, TC-160, TC-161, TC-162, TC-163 | 6 passed | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/withdraw-consent | TC-164, TC-165, TC-166, TC-167, TC-168, TC-169, TC-170 | 7 passed | — | mapped in Phase B |
| POST /api/student/wallet/present | TC-171, TC-172, TC-173, TC-174, TC-175, TC-176 | 6 passed | — | mapped in Phase B |
| PUT /api/institution/grants/{grantId}/policy | TC-177, TC-178, TC-179, TC-180, TC-181, TC-182 | 6 passed | — | mapped in Phase B |
