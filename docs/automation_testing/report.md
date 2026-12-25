# Test report — ACTPL-TruScholar/act-truspend

**COMPLETED: 179 passed, 1 passed on status only, 8 product failures, 3 set-up faults**

| | |
|---|---|
| Run | `e17dda4b-8bd3-4978-b348-27c5b72331b8` |
| Branch | `main` |
| Commit | `781c6ab1cd3b088ba55b1ac4c4b58c44fc935149` |
| Date | 25-12-2026 |
| Model cost | $19.44 (₹1,866) |
| Compute cost | $0.44 (₹42) |
| Knowledge base | 20 files in [knowledge_base/](knowledge_base/README.md), 114 business rules, 31 open questions |

## Counts

| Cases | Passed | Passed on status only | Product failures | Set-up faults | Not run | Environment only | Kept tests | Withheld tests |
|---|---|---|---|---|---|---|---|---|
| 230 | 179 | 1 | 8 | 3 | 39 | 0 | 47 | 0 |

## Verdict

230 cases were planned and 191 were sent to the running application. 179 passed and 1 passed on the status only. 8 answers differed from what the code says: they are listed first below and need a look. 3 cases failed because of the run's own set-up, not because of the application; each is listed below with its cause. 39 cases did not run; the reasons are counted below. Of 114 business rules, 52 have a test result and 62 have none.

## Look at first

| Case | Kind | Endpoint | Expected | What came back, and why |
|---|---|---|---|---|
| [TC-20](test-cases.md#tc-20) | product failure | GET /api/audit/summary | 200 — The request succeeds. Body {institutions[{id, name, issuerDid}], summary{grants{total, byStatus (an object the code fills: one key per g.status, each … | the case executor sent it as role auditor, institution_admin (requireRole(…)): 200 — FAIL: expected 200; field label missing — response: fields: institutions, ledger, summary |
| [TC-46](test-cases.md#tc-46) | product failure | GET /api/institution/overview | 200 — The request succeeds. Body {institution (the Institution document), summary{grants{total, byStatus (an object the code fills: one key per g.status, each … | the case executor sent it as role institution_admin (requireRole('institution_admin')): 200 — FAIL: expected 200; field label missing — response: fields: institution, recentTransactions |
| [TC-70](test-cases.md#tc-70) | product failure | GET /api/meta | 200 — The request succeeds. Body {categories[{code: "ONLINE_COURSE", label: "Online courses"}, {code: "CERTIFICATION", label: "Certification fees"}, {code … | the case executor sent it as the run's default session: 200 — FAIL: expected 200; field label missing — response: code ONLINE_COURSE; fields: categories, categoryLabels |
| [TC-106](test-cases.md#tc-106) | product failure | POST /api/institution/credentials/{credentialId}/revoke | 400 — Request body fails validation. Answer: "Request validation failed" (BAD_REQUEST). | the case executor sent it as role institution_admin (requireRole('institution_admin')): 200 — FAIL: expected 400; got status 200; the run cannot show its request violates `parse(revokeSchema, req.body) fails schema validation` (the guard at src/routes/middleware.js:53 (the line that throws is not resolved))  … |
| [TC-185](test-cases.md#tc-185) | product failure | POST /api/student/grants/{grantId}/eligibility/verify | 422 — Input.termsHash does not equal the freshly computed terms.hash. Answer: "The consent notice has changed. Please review it again." (TERMS_CHANGED). | the case executor sent it as role student (requireRole('student')): 422 — FAIL: expected 422; code TERMS_CHANGED not in the response; message not in the response — response: code CHALLENGE_INVALID; message "This verification request has expired or was already used. Please start again."; fields: error |
| [TC-201](test-cases.md#tc-201) | product failure | POST /api/student/grants/{grantId}/payments/preview | 400 — Request body fails validation. Answer: "Request validation failed" (BAD_REQUEST). | the case executor sent it as role student (requireRole('student')): 200 — FAIL: expected 400; got status 200; the run cannot show its request violates `req.params.grantId fails idParam.safeParse validation (parse(idParam, req.params.grantId))` (the guard at src/routes/middleware.js:53 (the line that throws is not … |
| [TC-211](test-cases.md#tc-211) | product failure | POST /api/student/grants/{grantId}/withdraw-consent | 409 — The request is refused when the condition in the Code column holds. Answer: "Only a suspended grant can be resumed" (CONFLICT). | the case executor sent it as role student (requireRole('student')): 200 — FAIL: expected 409; got status 200; the run cannot show its request violates `applyStatusLocked called with status === 'ACTIVE' and grant.status !== 'SUSPENDED' (not reachable from this handler since status passed is always 'CLOSED')` (the guard … |
| [TC-228](test-cases.md#tc-228) | product failure | PUT /api/institution/grants/{grantId}/policy | 400 — Computed policy hash equals grant.policyHash. Answer: "The new rules are identical to the current version" (BAD_REQUEST). | the case executor sent it as role institution_admin (requireRole('institution_admin')): 200 — FAIL: expected 400; got status 200; the app accepted input its own rule rejects — the run made the Grant, Institution in the state the case needs (create first: a Grant (the one the request names) with policyHash = hash) … |
| [TC-110](test-cases.md#tc-110) | set-up fault | POST /api/institution/credentials/{credentialId}/revoke | 200 — The request succeeds. Body {credential (the IssuedCredential document)} — values set by the code: credential.status: "REVOKED", credential.revokedAt … | the case executor sent it as role institution_admin (requireRole('institution_admin')): 404 — SET-UP FAULT, not a product failure: the case used state the run forced with a direct database write: the run inserted IssuedCredential itself, the app never made it, and the 404 answer comes from a check that reads that … |
| [TC-126](test-cases.md#tc-126) | set-up fault | POST /api/institution/grants/{grantId}/status | 200 — The request succeeds. Body {grant{id, programName, programRef, status: (the request's status), statusReason: (the request's reason), institution{id … | the case executor sent it as role institution_admin (requireRole('institution_admin')): 409 — SET-UP FAULT, not a product failure: the case used state the run forced with a direct database write, a state the app did not reach by its own rules, and the answer is about that state, so it says nothing about the … |
| [TC-151](test-cases.md#tc-151) | set-up fault | POST /api/institution/transactions/{txnRef}/review | 200 — The request succeeds. Body {transaction{id, grantId, status: "REJECTED" or "COMPLETED" or "PAYMENT_FAILED", merchant, amountPaise, category, note or … | the case executor sent it as role institution_admin (requireRole('institution_admin')): 409 — SET-UP FAULT, not a product failure: the case used state the run forced with a direct database write: the record's planned state was written to the database only, and the app answered 409 (DRUNIX: decision <record id> is not … |

## By module

| Module | Endpoints | Business rules | Rules with a result: test case / behaviour test / none | Cases: passed / failed / set-up fault / not run |
|---|---|---|---|---|
| [audit](knowledge_base/02-modules/audit.md) | 6 | [BR-001](knowledge_base/02-modules/audit.md), [BR-002](knowledge_base/02-modules/audit.md), [BR-003](knowledge_base/02-modules/audit.md), [BR-004](knowledge_base/02-modules/audit.md), [BR-005](knowledge_base/02-modules/audit.md), [BR-006](knowledge_base/02-modules/audit.md), [BR-007](knowledge_base/02-modules/audit.md), [BR-008](knowledge_base/02-modules/audit.md), [BR-009](knowledge_base/02-modules/audit.md), [BR-010](knowledge_base/02-modules/audit.md), [BR-011](knowledge_base/02-modules/audit.md), [BR-012](knowledge_base/02-modules/audit.md) (+13 more) | 4 / 8 / 13 | 23 / 1 / 0 / 0 |
| [auth](knowledge_base/02-modules/auth.md) | 3 | [BR-026](knowledge_base/02-modules/auth.md), [BR-027](knowledge_base/02-modules/auth.md), [BR-028](knowledge_base/02-modules/auth.md), [BR-029](knowledge_base/02-modules/auth.md), [BR-030](knowledge_base/02-modules/auth.md) | 1 / 1 / 3 | 8 / 0 / 0 / 1 |
| [dev](knowledge_base/02-modules/dev.md) | 1 | [BR-031](knowledge_base/02-modules/dev.md), [BR-032](knowledge_base/02-modules/dev.md) | 0 / 0 / 2 | 3 / 0 / 0 / 2 |
| [health](knowledge_base/02-modules/health.md) | 1 | [BR-033](knowledge_base/02-modules/health.md), [BR-034](knowledge_base/02-modules/health.md), [BR-035](knowledge_base/02-modules/health.md), [BR-036](knowledge_base/02-modules/health.md) | 0 / 1 / 3 | 1 / 0 / 0 / 0 |
| [institution](knowledge_base/02-modules/institution.md) | 14 | [BR-037](knowledge_base/02-modules/institution.md), [BR-038](knowledge_base/02-modules/institution.md), [BR-039](knowledge_base/02-modules/institution.md), [BR-040](knowledge_base/02-modules/institution.md), [BR-041](knowledge_base/02-modules/institution.md), [BR-042](knowledge_base/02-modules/institution.md), [BR-043](knowledge_base/02-modules/institution.md), [BR-044](knowledge_base/02-modules/institution.md), [BR-045](knowledge_base/02-modules/institution.md), [BR-046](knowledge_base/02-modules/institution.md), [BR-047](knowledge_base/02-modules/institution.md), [BR-048](knowledge_base/02-modules/institution.md) (+27 more) | 18 / 2 / 19 | 69 / 3 / 3 / 23 |
| [issuer](knowledge_base/02-modules/issuer.md) | 2 | [BR-076](knowledge_base/02-modules/issuer.md), [BR-077](knowledge_base/02-modules/issuer.md), [BR-078](knowledge_base/02-modules/issuer.md), [BR-079](knowledge_base/02-modules/issuer.md), [BR-080](knowledge_base/02-modules/issuer.md) | 2 / 1 / 2 | 6 / 0 / 0 / 0 |
| [merchants](knowledge_base/02-modules/merchants.md) | 1 | [BR-081](knowledge_base/02-modules/merchants.md) | 0 / 0 / 1 | 2 / 0 / 0 / 1 |
| [meta](knowledge_base/02-modules/meta.md) | 1 | [BR-082](knowledge_base/02-modules/meta.md) | 0 / 1 / 0 | 1 / 1 / 0 / 1 |
| [student](knowledge_base/02-modules/student.md) | 10 | [BR-083](knowledge_base/02-modules/student.md), [BR-084](knowledge_base/02-modules/student.md), [BR-085](knowledge_base/02-modules/student.md), [BR-086](knowledge_base/02-modules/student.md), [BR-087](knowledge_base/02-modules/student.md), [BR-088](knowledge_base/02-modules/student.md), [BR-089](knowledge_base/02-modules/student.md), [BR-090](knowledge_base/02-modules/student.md), [BR-091](knowledge_base/02-modules/student.md), [BR-092](knowledge_base/02-modules/student.md), [BR-093](knowledge_base/02-modules/student.md), [BR-094](knowledge_base/02-modules/student.md) (+20 more) | 10 / 3 / 19 | 69 / 3 / 0 / 11 |

## Not run, by reason

| Cases | Reason | Which |
|---|---|---|
| 7 | not arranged | [TC-45](test-cases.md#tc-45), [TC-96](test-cases.md#tc-96), [TC-114](test-cases.md#tc-114), [TC-138](test-cases.md#tc-138), [TC-148](test-cases.md#tc-148), [TC-183](test-cases.md#tc-183), [TC-187](test-cases.md#tc-187) |
| 7 | setup not created | [TC-41](test-cases.md#tc-41), [TC-107](test-cases.md#tc-107), [TC-125](test-cases.md#tc-125), [TC-137](test-cases.md#tc-137), [TC-149](test-cases.md#tc-149), [TC-166](test-cases.md#tc-166), [TC-229](test-cases.md#tc-229) |
| 6 | answered by an earlier guard | [TC-123](test-cases.md#tc-123), [TC-136](test-cases.md#tc-136), [TC-163](test-cases.md#tc-163), [TC-164](test-cases.md#tc-164), [TC-184](test-cases.md#tc-184), [TC-188](test-cases.md#tc-188) |
| 4 | a generated test passed but does not test this case | [TC-31](test-cases.md#tc-31), [TC-35](test-cases.md#tc-35), [TC-53](test-cases.md#tc-53), [TC-57](test-cases.md#tc-57) |
| 3 | inconclusive | [TC-143](test-cases.md#tc-143), [TC-186](test-cases.md#tc-186), [TC-227](test-cases.md#tc-227) |
| 3 | unreachable | [TC-66](test-cases.md#tc-66), [TC-69](test-cases.md#tc-69), [TC-135](test-cases.md#tc-135) |
| 2 | a server error is not an outcome a request can be built for | [TC-150](test-cases.md#tc-150), [TC-194](test-cases.md#tc-194) |
| 2 | lint refused it | [TC-49](test-cases.md#tc-49), [TC-81](test-cases.md#tc-81) |
| 2 | needs the app started with its setting the other way | [TC-92](test-cases.md#tc-92), [TC-155](test-cases.md#tc-155) |
| 1 | its generated test failed against the live app and was dropped | [TC-101](test-cases.md#tc-101) |
| 1 | not called | [TC-93](test-cases.md#tc-93) |
| 1 | the valid-input probe's request | [TC-87](test-cases.md#tc-87) |

## Read more

- [coverage.md](coverage.md): every business rule with its test cases, behaviour tests and result; every endpoint with its cases.
- [test-cases.md](test-cases.md): every case, what it expected and what came back.
- [knowledge_base/](knowledge_base/README.md): what the code says the product does, each fact with its source.
