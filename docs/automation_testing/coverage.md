# Coverage

0 business rule(s) and 39 endpoint(s); 39 of 39 rows have a test result. Rule ids (BR-xx) are defined in [knowledge_base/02-modules](knowledge_base/README.md); test case ids (TC-n) are in [test-cases.md](test-cases.md); SR-n is a behaviour test of the run.

| BR or endpoint id | AT test case ids | Result | Not tested: why | Repo's own test |
|---|---|---|---|---|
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
| POST /api/institution/credentials/{credentialId}/revoke | TC-94, TC-95, TC-96, TC-97, TC-98 | 4 passed, 1 not run | — | mapped in Phase B |
| POST /api/institution/grants | TC-99, TC-100, TC-101, TC-102, TC-103, TC-104 | 5 passed, 1 not run | — | mapped in Phase B |
| POST /api/institution/grants/{grantId}/status | TC-105, TC-106, TC-107, TC-108, TC-109, TC-110 | 5 passed, 1 not run | — | mapped in Phase B |
| POST /api/institution/students | TC-111, TC-112, TC-113, TC-114, TC-115, TC-116 | 4 passed, 1 passed on status only, 1 not run | — | mapped in Phase B |
| POST /api/institution/transactions/{txnRef}/review | TC-117, TC-118, TC-119, TC-120, TC-121, TC-122, TC-123 | 5 passed, 2 not run | — | mapped in Phase B |
| POST /api/student/aadhaar/sample-proof | TC-124, TC-125, TC-126, TC-127, TC-128 | 5 passed | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/eligibility/identity | TC-129, TC-130, TC-131, TC-132, TC-133, TC-134, TC-135, TC-136 | 6 passed, 1 failed, 1 not run | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/eligibility/request | TC-137, TC-138, TC-139, TC-140, TC-141, TC-142 | 6 passed | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/eligibility/verify | TC-143, TC-144, TC-145, TC-146, TC-147, TC-148, TC-149, TC-150 | 7 passed, 1 not run | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/payments | TC-151, TC-152, TC-153, TC-154, TC-155, TC-156, TC-157 | 6 passed, 1 not run | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/payments/preview | TC-158, TC-159, TC-160, TC-161, TC-162, TC-163 | 6 passed | — | mapped in Phase B |
| POST /api/student/grants/{grantId}/withdraw-consent | TC-164, TC-165, TC-166, TC-167, TC-168, TC-169, TC-170 | 7 passed | — | mapped in Phase B |
| POST /api/student/wallet/present | TC-171, TC-172, TC-173, TC-174, TC-175, TC-176 | 6 passed | — | mapped in Phase B |
| PUT /api/institution/grants/{grantId}/policy | TC-177, TC-178, TC-179, TC-180, TC-181, TC-182 | 6 passed | — | mapped in Phase B |
