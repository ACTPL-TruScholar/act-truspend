# Glossary

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

| Term | Meaning | Source |
|---|---|---|
| Challenge | a record of the product | `src/db/models/challenge.js:8-19` |
| ConsentVersion | a record of the product | `src/db/models/consent-version.js:8-16` |
| Grant | a record of the product | `src/db/models/grant.js:20-96` |
| Institution | a record of the product | `src/db/models/institution.js:7-16` |
| IssuedCredential | a record of the product | `src/db/models/issued-credential.js:7-21` |
| LedgerIndexEntry | a record of the product | `src/db/models/ledger-index.js:10-21` |
| Merchant | a record of the product | `src/db/models/merchant.js:8-17` |
| StatusList | a record of the product | `src/db/models/status-list.js:7-14` |
| Student | a record of the product | `src/db/models/student.js:10-26` |
| Transaction | a record of the product | `src/db/models/transaction.js:12-116` |
| User | a record of the product | `src/db/models/user.js:9-20` |
| Wallet | a record of the product | `src/db/models/wallet.js:7-37` |
| PENDING_ELIGIBILITY | a value of Grant.status; set at `src/services/grants.js:126` | `src/db/models/grant.js:86` |
| ACTIVE | a value of Grant.status; set at `src/services/grants.js:320`, `src/vc/issuer.js:119`, `src/vc/issuer.js:180` | `src/db/models/grant.js:86` |
| SUSPENDED | a value of Grant.status | `src/db/models/grant.js:86` |
| CLOSED | a value of Grant.status | `src/db/models/grant.js:86` |
| EXPIRED | a value of Grant.status | `src/db/models/grant.js:86` |
| ACTIVE | a value of IssuedCredential.status; set at `src/services/grants.js:320`, `src/vc/issuer.js:119`, `src/vc/issuer.js:180` | `src/db/models/issued-credential.js:19` |
| REVOKED | a value of IssuedCredential.status; set at `src/vc/issuer.js:197` | `src/db/models/issued-credential.js:19` |
| PENDING_REVIEW | a value of Transaction.status; set at `src/services/payments.js:38`, `src/services/payments.js:240` | `src/db/models/transaction.js:111` |
| REJECTED | a value of Transaction.status; set at `src/services/payments.js:251` | `src/db/models/transaction.js:111` |
| PROCESSING | a value of Transaction.status | `src/db/models/transaction.js:111` |
| COMPLETED | a value of Transaction.status; set at `src/services/payments.js:303` | `src/db/models/transaction.js:111` |
| PAYMENT_FAILED | a value of Transaction.status; set at `src/services/payments.js:273` | `src/db/models/transaction.js:111` |
| SUCCESS | a value of Transaction.payment.status; set at `src/payments/upi-simulator.js:32`, `src/services/payments.js:306` | `src/db/models/transaction.js:83` |
| FAILED | a value of Transaction.payment.status; set at `src/payments/upi-simulator.js:26`, `src/payments/upi-simulator.js:29`, `src/services/payments.js:276` | `src/db/models/transaction.js:83` |
