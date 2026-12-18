# Module: auth

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-23)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `GET /api/auth/me` (see [04-interfaces](../04-interfaces.md))
- `POST /api/auth/login` (see [04-interfaces](../04-interfaces.md))
- `POST /api/auth/logout` (see [04-interfaces](../04-interfaces.md))

## Business rules

- **BR-029** Authentication accepts either a Bearer header token or the session cookie, resolving to a user attached to the response for downstream handlers. — `src/routes/middleware.js:17-25`
- **BR-030** The session cookie is always HttpOnly and SameSite=Strict, scoped to /api, and marked secure only in production. — `src/routes/auth.js:25-36`
- **BR-031** A successful login clears the recorded failed-attempt count for that client/username key. — `src/auth/auth.js:45`
- TBD (OQ-17)
- TBD (OQ-18)
- **BR-032** POST/PUT/PATCH/DELETE requests must carry application/json content-type or are rejected with 415. — `src/routes/middleware.js:46-51`
- **BR-033** Sessions are issued with an 8-hour expiry and the session cookie is set to match. — `src/auth/auth.js:5`
- **BR-034** Response shape is built by publicUser(), which strips the user object down to id, username, displayName, role, institutionId, studentId, and organisation. — `src/routes/auth.js:6-14`
- TBD (OQ-20)
- **BR-035** Password hashing/comparison is always performed (even if user not found) so response timing does not reveal whether a username exists. — `src/auth/auth.js:36-39`
- **BR-036** Credential check uses timingSafeEqual and also requires expected.length === candidate.length to succeed. — `src/auth/auth.js:40`
- TBD (OQ-21)
- TBD (OQ-22)
- **BR-037** Cookie is cleared with options httpOnly: true, sameSite: 'strict', secure (value from variable 'secure'), path: '/api' — `src/routes/auth.js:41`

## User flows

- As an authenticated user, I can fetch my own profile so that the client can confirm who is logged in. — `src/routes/auth.js:45-47`
- As a public visitor, I can request a bearer token at login so that I can authenticate without relying on cookies. — `src/routes/auth.js:37`
- As a public visitor, I can log in with my username and password so that I receive a session cookie and my user profile. — `src/routes/auth.js:27-38`
- A user logs in and later logs out, clearing their session cookie. — `src/routes/auth.js:27-43`
- A user logs in to obtain a token/cookie, then uses it to fetch their own profile. — `src/routes/auth.js:27-47`
- As a public visitor, I can log out so that my session cookie is cleared. — `src/routes/auth.js:40-43`

## Known issues and do-not-touch

- TBD (OQ-16)
