# Module: auth

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-026** A successful login clears the recorded failed-attempt count for that client/username key. — `src/auth/auth.js:45`
  - Tested by: SR-37 (not run)
- **BR-027** POST/PUT/PATCH/DELETE requests must be sent as application/json or are rejected with 415. — `src/routes/middleware.js:46-51`
  - Tested by: [TC-1](../../test-cases.md#tc-1), [TC-86](../../test-cases.md#tc-86), [TC-88](../../test-cases.md#tc-88), SR-40 (passed)
  - Also stated as: POST/PUT/PATCH/DELETE requests (including this reset call) must be sent as application/json or are rejected.
- **BR-028** User lookup uses a case-insensitive collation on username. — `src/auth/auth.js:35`
  - Tested by: SR-125 (not run)
- **BR-029** Credential match requires: user exists, hash lengths equal, and timingSafeEqual succeeds. — `src/auth/auth.js:40`
  - Tested by: SR-124 (partly tested)
- **BR-030** JWT claims include sub (user id), role, iat, and exp = iat + SESSION_TTL_SECONDS. — `src/auth/auth.js:47-49`
  - Tested by: SR-126 (not run)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- currentUser reads res.locals.user, which must have been set upstream (e.g. by authenticate middleware) prior to reaching this handler; if absent, an unauthorised error is thrown — `src/routes/middleware.js:37-39`
- App-level authenticate(ctx.auth) middleware runs before route handlers, presumably populating res.locals.user when a valid session/token is present — `src/app.js:41`
- Password is always hashed via scryptSync, even for nonexistent users, using a fallback salt/hash so response timing does not reveal whether the username exists. — `src/auth/auth.js:36-39`
- Cookie named AuthService.cookieName is cleared with options httpOnly: true, sameSite: 'strict', secure (value from variable 'secure'), path: '/api' — `src/routes/auth.js:41`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "auth/login-rate-limit": its cited lines do not hold what it says (it cites 'src/auth/auth.js:30-33', 'src/auth/auth.js:5-7').
- the rule "auth/login-timing-safe": its cited lines do not hold what it says (it cites 'src/auth/auth.js:36-44').
- the rule "auth/session-ttl" ('src/routes/auth.js:30-36', 'src/auth/auth.js:5'): the rule check did not confirm it: number(s) 8 not on the cited lines.
- a rule read for 'POST /api/auth/login' ('src/auth/auth.js:28'): literal 'unknown' not on the cited lines.
- the flow "auth/login-then-logout": its cited lines do not hold what it says (it cites 'src/routes/auth.js:27-43').
- the flow "auth/login-then-me": its cited lines do not hold what it says (it cites 'src/routes/auth.js:27-47', 'src/routes/middleware.js:17-25').
- the story "auth/user-login-bearer": its cited lines do not hold what it says (it cites 'src/routes/auth.js:37').

## Interfaces

- `GET /api/auth/me` (see [04-interfaces](../04-interfaces.md))
- `POST /api/auth/login` (see [04-interfaces](../04-interfaces.md))
- `POST /api/auth/logout` (see [04-interfaces](../04-interfaces.md))

## User flows

- As a user, I can log in with username and password so that I receive a session cookie and user profile. — `src/routes/auth.js:27-38`
- As a user, I can log out so that my session cookie is cleared. — `src/routes/auth.js:40-43`
- As an authenticated user, I can fetch my own profile so that I know who I'm logged in as. — `src/routes/auth.js:45-47`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-04](../open-questions.md#oq-04) (PM): What is the module "auth" responsible for, in one sentence?
- [OQ-24](../open-questions.md#oq-24) (PM): The rate-limit key combines clientKey (req.ip) and username; is the attempts store shared process-wide and does it ever expire/clean up outside resetAt checks on new attempts?
