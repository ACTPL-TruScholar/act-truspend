# Endpoints (from the code)

_Generated — not verified by the owner._

| Endpoint | Handler | Guards | Branches / statuses | Test cases |
|---|---|---|---|---|
| GET /api/audit/blocks | `inline handler (src/routes/audit.js)` | 2 | 2 | 4 |
| GET /api/audit/events | `inline handler (src/routes/audit.js)` | 3 | 2 | 4 |
| GET /api/audit/grants/{grantId} | `inline handler (src/routes/audit.js)` | 3 | 2 | 4 |
| GET /api/audit/integrity | `inline handler (src/routes/audit.js)` | 2 | 1 | 3 |
| GET /api/audit/summary | `inline handler (src/routes/audit.js)` | 3 | 1 | 3 |
| GET /api/audit/transactions/{txnRef}/verify | `inline handler (src/routes/audit.js)` | 3 | 2 | 4 |
| GET /api/auth/me | `inline handler (src/routes/auth.js)` | 1 | 2 | 2 |
| GET /api/health | `inline handler (src/routes/public.js)` | 0 | 1 | 1 |
| GET /api/institution/credentials | `inline handler (src/routes/institution.js)` | 3 | 1 | 3 |
| GET /api/institution/grants | `inline handler (src/routes/institution.js)` | 3 | 1 | 3 |
| GET /api/institution/grants/{grantId} | `inline handler (src/routes/institution.js)` | 3 | 3 | 4 |
| GET /api/institution/overview | `inline handler (src/routes/institution.js)` | 3 | 1 | 3 |
| GET /api/institution/reviews | `inline handler (src/routes/institution.js)` | 3 | 1 | 3 |
| GET /api/institution/students | `inline handler (src/routes/institution.js)` | 3 | 1 | 3 |
| GET /api/institution/transactions | `inline handler (src/routes/institution.js)` | 3 | 1 | 3 |
| GET /api/issuer/{institutionId}/did.json | `inline handler (src/routes/public.js)` | 0 | 2 | 2 |
| GET /api/issuer/{institutionId}/status/1 | `inline handler (src/routes/public.js)` | 0 | 2 | 2 |
| GET /api/merchants | `inline handler (src/routes/public.js)` | 2 | 1 | 3 |
| GET /api/meta | `inline handler (src/routes/public.js)` | 2 | 1 | 3 |
| GET /api/student/grants/{grantId} | `inline handler (src/routes/student.js)` | 4 | 1 | 4 |
| GET /api/student/overview | `inline handler (src/routes/student.js)` | 4 | 2 | 4 |
| POST /api/auth/login | `inline handler (src/routes/auth.js)` | 1 | 2 | 3 |
| POST /api/auth/logout | `inline handler (src/routes/auth.js)` | 0 | 1 | 1 |
| POST /api/dev/reset | `inline handler (src/app.js)` | 3 | 2 | 4 |
| POST /api/institution/credentials | `inline handler (src/routes/institution.js)` | 3 | 3 | 5 |
| POST /api/institution/credentials/{credentialId}/revoke | `inline handler (src/routes/institution.js)` | 3 | 4 | 5 |
| POST /api/institution/grants | `inline handler (src/routes/institution.js)` | 3 | 3 | 4 |
| POST /api/institution/grants/{grantId}/status | `inline handler (src/routes/institution.js)` | 3 | 4 | 4 |
| POST /api/institution/students | `inline handler (src/routes/institution.js)` | 3 | 3 | 4 |
| POST /api/institution/transactions/{txnRef}/review | `inline handler (src/routes/institution.js)` | 3 | 4 | 4 |
| POST /api/student/aadhaar/sample-proof | `inline handler (src/routes/student.js)` | 4 | 4 | 6 |
| POST /api/student/grants/{grantId}/eligibility/identity | `inline handler (src/routes/student.js)` | 4 | 1 | 4 |
| POST /api/student/grants/{grantId}/eligibility/request | `inline handler (src/routes/student.js)` | 4 | 1 | 4 |
| POST /api/student/grants/{grantId}/eligibility/verify | `inline handler (src/routes/student.js)` | 4 | 1 | 4 |
| POST /api/student/grants/{grantId}/payments | `inline handler (src/routes/student.js)` | 4 | 1 | 4 |
| POST /api/student/grants/{grantId}/payments/preview | `inline handler (src/routes/student.js)` | 4 | 1 | 4 |
| POST /api/student/grants/{grantId}/withdraw-consent | `inline handler (src/routes/student.js)` | 4 | 1 | 4 |
| POST /api/student/wallet/present | `inline handler (src/routes/student.js)` | 4 | 4 | 6 |
| PUT /api/institution/grants/{grantId}/policy | `inline handler (src/routes/institution.js)` | 3 | 4 | 4 |
