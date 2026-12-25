# Open questions

Each line is something only a person can answer. The owner is a role, never a person: intent, limits and money go to the PM; architecture, data and errors to the Tech Lead; process, release and environments to the Team Lead. What the code check could not confirm is not here: it is listed in each part, under "Not confirmed by the code check".

| Id | Part | Question | Owner role |
|---|---|---|---|
| OQ-01 | 02-modules/audit | What is the module "audit" responsible for, in one sentence? | PM<a id="oq-01"></a> |
| OQ-02 | 02-modules | Which team owns each module? | Team Lead<a id="oq-02"></a> |
| OQ-03 | 07-known-issues | Which areas are fragile or must not be touched, and what debt is known? | Tech Lead<a id="oq-03"></a> |
| OQ-04 | 02-modules/auth | What is the module "auth" responsible for, in one sentence? | PM<a id="oq-04"></a> |
| OQ-05 | 02-modules/dev | What is the module "dev" responsible for, in one sentence? | PM<a id="oq-05"></a> |
| OQ-06 | 02-modules/health | What is the module "health" responsible for, in one sentence? | PM<a id="oq-06"></a> |
| OQ-07 | 02-modules/institution | What is the module "institution" responsible for, in one sentence? | PM<a id="oq-07"></a> |
| OQ-08 | 02-modules/issuer | What is the module "issuer" responsible for, in one sentence? | PM<a id="oq-08"></a> |
| OQ-09 | 02-modules/merchants | What is the module "merchants" responsible for, in one sentence? | PM<a id="oq-09"></a> |
| OQ-10 | 02-modules/meta | What is the module "meta" responsible for, in one sentence? | PM<a id="oq-10"></a> |
| OQ-11 | 02-modules/student | What is the module "student" responsible for, in one sentence? | PM<a id="oq-11"></a> |
| OQ-12 | 01-product-overview | What are the product's current KPI numbers, with source and date? | PM<a id="oq-12"></a> |
| OQ-13 | 03-data | What is the lawful basis and the consent handling for each personal-data field? | PM<a id="oq-13"></a> |
| OQ-14 | 03-data | How long is each record kept, and where does the data reside? | Tech Lead<a id="oq-14"></a> |
| OQ-15 | 05-performance | What is the measured p95 latency in production, with source and date? | Team Lead<a id="oq-15"></a> |
| OQ-16 | 05-performance | What is the measured uptime, with source and date? | Team Lead<a id="oq-16"></a> |
| OQ-17 | 05-performance | What are the current volumes (requests, records) in production? | Team Lead<a id="oq-17"></a> |
| OQ-18 | 05-performance | What does the product cost to run per month (₹)? | PM<a id="oq-18"></a> |
| OQ-19 | 06-decisions | Which architecture decisions were taken, and where are they recorded? The repository holds no decision record. | Tech Lead<a id="oq-19"></a> |
| OQ-20 | 08-conventions | Which team conventions apply (branching, reviews, naming)? The repository states none. | Team Lead<a id="oq-20"></a> |
| OQ-21 | 10-in-progress | Which changes are in progress on this product, and which modules do they touch? | Team Lead<a id="oq-21"></a> |
| OQ-22 | 02-modules/audit | Where does an auditor's 'organisation' field come from and how is it set, to construct a test user whose scope covers specific institutions? | PM<a id="oq-22"></a> |
| OQ-23 | 02-modules/audit | The expected_behaviour lists a 401 'via scopeOf → currentUser → unauthorised' for these endpoints, but the shown scopeOf code (lines 19-24) calls currentUser(res) directly without a visible !user check — the currentUser helper's internal unauthorised throw is not in the shown slices, so its exact condition cannot be verified here. | PM<a id="oq-23"></a> |
| OQ-24 | 02-modules/auth | The rate-limit key combines clientKey (req.ip) and username; is the attempts store shared process-wide and does it ever expire/clean up outside resetAt checks on new attempts? | PM<a id="oq-24"></a> |
| OQ-25 | 02-modules/health | Although authenticate(ctx.auth) middleware runs before /api/health and parses any bearer/cookie token into res.locals.user, the handler never reads res.locals.user — is this intentional (auth is harmless no-op here) or leftover wiring? | PM<a id="oq-25"></a> |
| OQ-26 | 02-modules/institution | The expected_behaviour lists a 404 'Institution not found' via institutionOf → ctx.grants.institution → notFound, but the code shown for institutionOf only calls ctx.grants.institution(currentUser(res).institutionId) without showing that function's body — what condition in storage causes it to return not-found? | PM<a id="oq-26"></a> |
| OQ-27 | 02-modules/institution | How would a caller of POST /api/institution/credentials cause format to be 'vc+sd-jwt' (the legacy path) since the handler always calls issueEligibilityCredential without passing a format option? | PM<a id="oq-27"></a> |
| OQ-28 | 02-modules/student | What specific conditions (beyond usedAt and grantId/studentId match) make openChallenge treat a challenge as invalid (e.g. TTL expiry), since only a partial condition is shown? | PM<a id="oq-28"></a> |
| OQ-29 | 02-modules/student | What exact validation rule does idParam (used to parse req.params.grantId) enforce — the code shown only calls parse(idParam, ...) without showing the schema definition. | PM<a id="oq-29"></a> |
| OQ-30 | 02-modules/student | Does the preview endpoint have any side effects (e.g. logging a preview attempt) beyond computing and returning the decision, since the code shown only calls evaluate/preview without a store write? | PM<a id="oq-30"></a> |
| OQ-31 | 02-modules/student | What value is ctx.verifierAudience configured to in each environment, and is it rejectable to test the mismatch case deterministically? | PM<a id="oq-31"></a> |
