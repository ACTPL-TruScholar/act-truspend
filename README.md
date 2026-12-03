<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/truspend-logo-dark.svg">
    <img src="docs/assets/truspend-logo-light.svg" alt="TruSpend: verified identity, intelligent consent, purpose-bound payments" width="480">
  </picture>
</p>

# TruSpend – DRUNIX Hackathon 2026

**Verified identity. Intelligent consent. Purpose-bound payments.**

TruSpend is a trust layer for purpose-bound institutional payments. An institution gives an eligible student a grant (for example, a ₹10,000 learning grant valid for six months), and TruSpend:

1. **Verifies eligibility** with a W3C Verifiable Credential, revealing only the attributes the grant needs.
2. **Applies programmable consent**: permitted purposes, limits, validity and approval rules.
3. **Checks each payment** with the consent rules and **AI-Powered Risk Intelligence**, an explainable risk model.
4. **Pays over UPI** (simulated in this prototype). TruSpend never holds funds.
5. **Records every grant, consent and decision on DRUNIX** as pseudonymous references and hashes, so participating organisations share one tamper-evident history.

Tracks: Financial Inclusion (primary), AI & Fraud Detection, Real-Time Payments.

> Prototype with **synthetic data only**. No real students, institutions, merchants or payments are involved.

## Live demo

**Demo link:** <https://api.testspend.truscholar.io/login>

All demo accounts use the password **`12345678`**. On the sign-in page, click an account to fill in its username.

| Username | Role | Try this |
|---|---|---|
| `ananya` | Student, eligible, grant awaiting activation | Verify eligibility (Aadhaar OVSE + Verifiable Credential), accept consent, make payments |
| `kabir` | Student, eligible, no grant yet | Student view before a grant is issued |
| `meera` | Student, not eligible | Eligibility check fails, so the grant cannot be activated |
| `admin.dit` | Institution: Grants Office, Demo Institute of Technology | Issue grants, set spending rules, review flagged payments |
| `auditor` | Sponsor: Demo Learning Foundation | Read-only audit of grants and the shared ledger |

The step-by-step walkthrough is in [docs/demo-script.md](docs/demo-script.md).

The hosted demo records to the DRUNIX ledger simulator, which runs the same chaincode as the network. To run on the DRUNIX network itself, see [On the DRUNIX network](#on-the-drunix-network). Aadhaar verification and UPI are simulated.

## Quick start

Prerequisites:
- **Node.js ≥ 22.18** (Node 24 recommended).
- **Python 3.12**.
- **MongoDB** running on `localhost:27017`.
- **Docker**, only for the DRUNIX network.
- **Go**, only for the optional Go chaincode.

```bash
npm run setup                                  # Node dependencies + AI-Powered Risk Intelligence virtualenv and model
cp services/api/.env.example services/api/.env # optional: set DEMO_PASSWORD
npm run dev                                    # AI-Powered Risk Intelligence :8001, API :4000, web :5173
```

Open <http://localhost:5173>. If you did not set `DEMO_PASSWORD`, the API prints a generated password on start-up.

Off-chain records live in MongoDB. The API seeds the synthetic demo data into an empty database on first start. It uses the `TruSpend` database with DRUNIX (`npm run dev:drunix`) and `TruSpend_local` with the local ledger simulator (`npm run dev`), so records that refer to one ledger never mix with the other. Set `MONGODB_URI` or `MONGODB_DB` in `services/api/.env` to change this.

### On the DRUNIX network

The network runs NPCI's official DRUNIX images and source ([npci/drunix](https://github.com/npci/drunix)). With Docker running:

```bash
npm run network:up       # 2 organisations (TruSpend, DIT), each with a Lite Peer, a Committing Peer, a Validation Service, YugabyteDB and KeyDB; Raft orderer, 3 CAs, TLS
npm run network:deploy   # deploy the JavaScript chaincode; both organisations approve and endorse
npm run dev:drunix       # same app, now writing to DRUNIX through the Fabric Gateway
```

The first `network:up` clones DRUNIX into `network/drunix` and builds its tools image, which takes a few minutes. Everything DRUNIX-related lives in [`network/`](network/README.md), laid out like the official `drunix-network`: the chaincode in `network/chaincode`, the network scripts in `network/truspend-network`. See [network/README.md](network/README.md) for the topology, how DRUNIX differs from Fabric, identities and the `stop`/`down` commands.

| Account | Role | Starting state |
|---|---|---|
| `ananya` | Student | Eligible; a ₹10,000 Learning Grant is waiting for her eligibility proof |
| `kabir` | Student | Eligible; no grant yet (create one live) |
| `meera` | Student | Registrar has marked her not eligible, so verification fails |
| `admin.dit` | Institution grants office | Creates grants, approves payments, issues and revokes credentials |
| `auditor` | Sponsor (Demo Learning Foundation) | Read-only ledger and programme totals, no student identities |

[docs/demo-script.md](docs/demo-script.md) walks through an 8-minute demo for judges.

### Register a student and issue their identity credential

Sign in as `admin.dit`, open **Students**, and choose **Add student**. Enter the student's ID, name, date of birth, contact details, course, department, year of study, enrolment start/end dates, grant eligibility, and a username/password. Registration creates their account and issues a BBS signed identity/eligibility VC into their wallet. New accounts use their individual password; the five demo accounts continue to use `DEMO_PASSWORD`.

The student can sign in using the username field on the login page and see their wallet before receiving any grant. They can inspect all identity/course attributes, view the signed JSON, and download the VC. **Revoke** on the institution's Students page updates the signed status list; the wallet shows the revocation reason, and eligibility verification and grant payments check that status. The wallet refreshes on window focus and every 15 seconds while visible. Re-issuing creates a new BBS credential and retains the old credential's history; revoke an older credential separately if needed.

## Architecture

```mermaid
flowchart LR
  subgraph Student
    W[Wallet<br/>BBS signed VC]
  end
  subgraph TruSpend API
    V[VC verifier]
    C[Consent engine]
    D[Decision engine]
    P[Payment orchestration]
  end
  G[AI-Powered Risk Intelligence<br/>FastAPI + scikit-learn]
  U[UPI rail<br/>simulated PSP]
  L[(DRUNIX<br/>truspend chaincode)]
  O[(MongoDB TruSpend<br/>personal data)]
  I[Institution issuer<br/>status list]

  W -- minimum-disclosure presentation --> V
  V -- issuer keys --> L
  V -- revocation status --> I
  P --> C --> D
  D -- transaction features only --> G
  D -- decision hash --> L
  P -- approved payments --> U
  P -- utilisation --> L
  P --- O
```

| Component | Path | Technology |
|---|---|---|
| Web app (student, institution, auditor) | [`apps/web`](apps/web) | React 19, Vite, TypeScript |
| API: VC issuer, wallet and verifier; consent and decision engines; UPI simulator; ledger adapters | [`services/api`](services/api) | Node.js 24, JavaScript (ES modules), Express 5, zod |
| AI-Powered Risk Intelligence service | [`services/guardian-ai`](services/guardian-ai) | Python 3.12, FastAPI, scikit-learn Isolation Forest |
| DRUNIX chaincode | [`network/chaincode/truspend`](network/chaincode/truspend) | JavaScript, fabric-contract-api 2.5 (DRUNIX is Fabric 2.5-compatible; Go alternative in [`network/chaincode/truspend-go`](network/chaincode/truspend-go)) |
| Off-chain database (students, institutions, grants, payments, credentials) | [`services/api/src/db/models`](services/api/src/db/models) | MongoDB 8, Mongoose 9: one validated model per collection |
| Local DRUNIX network | [`network/truspend-network`](network/truspend-network) | DRUNIX 1.0.0 (official `npcioss` images), YugabyteDB, KeyDB, Fabric CA 1.5.22, Docker |
| Interface specs | [`docs/`](docs) | Ledger contract, AI-Powered Risk Intelligence contract, architecture, API |

The API talks to DRUNIX through one interface with two implementations:

- `LEDGER_MODE=local` (default, no Docker needed): a hash-chained, endorsement-signed block file. It executes the real JavaScript chaincode against an in-memory Fabric stub, and it detects any edit to the file.
- `LEDGER_MODE=fabric`: the Fabric Gateway client calls the chaincode on a DRUNIX network. `npm run dev:drunix` uses the local network from [`network/`](network/README.md).

More detail: [docs/architecture.md](docs/architecture.md) · [docs/api.md](docs/api.md) · [docs/drunix-ledger.md](docs/drunix-ledger.md) · [docs/guardian-ai.md](docs/guardian-ai.md)

## How a payment is decided

| Outcome | When | What happens |
|---|---|---|
| **Rejected** | A consent rule fails, for example: wrong purpose, non-education merchant, over the per-payment or purpose limit, insufficient balance, grant inactive or expired, or credential revoked | Not paid. The attempt is still recorded on DRUNIX. |
| **Flagged** | AI risk ≥ flag threshold (default 60) | Amount held; the institution reviews it |
| **Approval required** | Above the approval amount, a purpose that always needs approval, an unverified or unregistered merchant, AI risk ≥ 30, or AI-Powered Risk Intelligence unavailable | Amount held; the institution approves or rejects it |
| **Approved** | Everything passes | Paid over UPI immediately; utilisation recorded on DRUNIX |

AI-Powered Risk Intelligence can only escalate a payment. It never approves something the rules reject, and if it is unreachable the payment goes to a person rather than being approved.

## Tests

```bash
npm test                                                   # Chaincode + API: BBS/legacy VC, registration, ledger, MongoDB, consent, decisions, end-to-end HTTP
npm run typecheck                                          # Web app
cd services/guardian-ai && .venv/bin/python -m pytest      # AI-Powered Risk Intelligence: 130 tests
network/truspend-network/network.sh smoke                 # Live chaincode on DRUNIX: an ABAC refusal, Lite/Committing Peer roles
cd network/chaincode/truspend-go && go test -race ./...    # Go alternative: 29 tests, 253 subtests (needs Go ≥ 1.25)
```

## Docker

```bash
cp .env.example .env && chmod 600 .env   # fill in the secrets, and choose Atlas (MONGODB_URI) or a MongoDB container
docker compose up --build                 # http://localhost:4000
```

The compose file runs the API in production mode. It uses an external MongoDB such as Atlas when `MONGODB_URI` is set; otherwise, with `COMPOSE_PROFILES=local-db`, it runs its own password-protected MongoDB container, which is not published to the host. The API serves the built web app, requires the secrets above and disables demo reset unless you set `ALLOW_DEMO_RESET=true` (for a hosted demo with synthetic data only). The images have not yet been built and tested in this repository.

## Privacy and security

- **Nothing personal on DRUNIX.** Beneficiaries are keyed HMAC pseudonyms. Policies, presentations, consent notices, decisions, review notes and UPI references are anchored as SHA-256 hashes.
- **Minimum disclosure.** New credentials use BBS signatures (`bbs-2023`, BLS12-381) and derived proofs to reveal only selected claims. Existing SD-JWT credentials remain supported. The verifier discards anything it did not request.
- **DPDP Act, 2023.** Students see a consent notice covering purpose, data items, retention and rights, and can withdraw consent. That consent is recorded on DRUNIX. AI-Powered Risk Intelligence receives transaction features only and builds no student profile.
- **Secure defaults:**
  - Strict input validation on every endpoint and chaincode function.
  - HttpOnly, SameSite=Strict session cookies and JSON-only state changes (CSRF protection).
  - Login rate limiting, helmet headers and role-scoped data access.
  - Logs redact secrets and free text.
  - Secrets come from the environment; production refuses to start without them.

Before any use with real people or money, TruSpend needs legal, regulatory, security and privacy review. That includes confirming the lawful basis and consent handling under the DPDP Act, the roles of institutions, sponsors and payment participants, and a regulated PSP/bank integration. Deploying to shared environments should go through change management.

## Status and limitations

- Implements the **institution-to-student learning grant** journey from the proposal. The guardian-to-teen allowance journey in the original plan is not built.
- **UPI is simulated.** One possible production pattern is delegated payments from the institution's account (for example, UPI Circle-style delegation), subject to PSP/bank partner support.
- The **student wallet is simulated server-side** so the demo runs in any browser. A production wallet keeps the holder key on the student's device.
- **Off-chain storage** is MongoDB (`services/api/src/db/models`). The local development server needs no login. Production requires an authenticated `MONGODB_URI`, and still needs encryption at rest, backups and a retention policy.
- **DRUNIX:** the full journey has been run on the local two-organisation DRUNIX network in `network/`, built from the official DRUNIX 1.0.0 release. A hosted DRUNIX channel needs its own identities and endpoints; see [network/README.md](network/README.md).
- **AI-Powered Risk Intelligence** is trained on synthetic data with hand-set rule weights. See its model card in [services/guardian-ai/README.md](services/guardian-ai/README.md).

## Team workstreams

| Workstream | Start here |
|---|---|
| Backend | `services/api/src/services`, `services/api/src/consent`, `services/api/src/decision` |
| Blockchain / DRUNIX | `network/chaincode/truspend`, `network/truspend-network`, `services/api/src/ledger`, `docs/drunix-ledger.md` |
| Identity / VC | `services/api/src/vc` |
| AI / AI-Powered Risk Intelligence | `services/guardian-ai`, `docs/guardian-ai.md` |
| Frontend | `apps/web/src` |
| Payment integration | `services/api/src/payments` (implement `PaymentRail` for a real PSP) |
| Integration and testing | `services/api/test` |
