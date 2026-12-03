<img src="assets/truspend-mark.svg" alt="TruSpend" width="44">

# Demo script (about 8 minutes)

Start from fresh data: sign in as `admin.dit` → **Overview** → **Reset demo data**, or run `npm run seed` with the API stopped. Keep two browser windows open (one normal, one private) so you can switch between the student and the institution without signing out.

Payments made within a few minutes of each other raise AI-Powered Risk Intelligence's velocity signals (`RAPID_REPEAT`, `HIGH_VELOCITY`). That is intended behaviour and worth pointing out. For a clean approve, then flag, then reject sequence, follow the order below.

## 1. The problem (30 s)

The login page lists the four building blocks. The point to make: UPI moves money well, but an institution cannot tell whether the recipient was eligible and whether the money went on the agreed purpose. TruSpend adds that trust layer and keeps the money on UPI.

## 2. Eligibility with minimum disclosure (2 min) · student `ananya`

1. The grant shows **₹10,000 · Awaiting eligibility**. Click **Verify eligibility**.
2. **Aadhaar (OVSE)**: give Aadhaar consent and click **Verify Aadhaar**. TruScholar, as the OVSE, checks UIDAI's signature, that the offline proof is under 72 hours old, and that the name and date of birth match the registrar record. UIDAI is simulated in the prototype. Choose **Sample proof of a different person** first to show a failed match, then **Sample proof with my details**. Nothing from Aadhaar is stored, and only a hash of the result goes on DRUNIX.
3. The verifier asks for only **enrolment status** and **learning grant eligibility**; the programme is optional. Name, date of birth, student ID and scholarship category stay in the wallet.
4. **Consent notice**: data fiduciary, purpose, what is shared, what is never collected, retention and rights (DPDP Act, 2023). Accept it.
5. **Verification** shows each check:
   - trusted issuer from the DRUNIX registry;
   - issuer signature;
   - holder binding to this request's nonce;
   - beneficiary match;
   - revocation status list;
   - eligibility criteria;
   - minimum disclosure;
   - Aadhaar identity (OVSE).

   The grant becomes **Active**, and only hashes of the presentation and of the Aadhaar check go on the ledger.

## 3. Purpose-bound payments (2 min) · student `ananya`

Each **Pay** first runs the grant rules and AI-Powered Risk Intelligence without recording anything, then asks the student to confirm: **Confirm and pay** when no risk is found, or **Send for approval** / **Send for review** with the risk score and the reason. A refused payment needs no confirmation; it is recorded on DRUNIX straight away.

1. Pay **₹2,000 to LearnSphere Online Academy** (online course). The confirmation shows "No risk found" and the AI risk score; choose **Confirm and pay**. It is **approved** and paid over the simulated UPI rail, with an RRN shown. The balance drops to **₹8,000**.
2. Pay **₹1,500 to Gadget Galaxy Electronics**. It is **rejected**: "Merchant does not match the permitted grant purpose." AI-Powered Risk Intelligence is not consulted, because the rules are final.
3. Pay **₹1,200 to SkillUp Edu Hub** (unverified, registered 12 days ago). It is sent to a person in either case:
   - Within 5 minutes of the previous payment, AI-Powered Risk Intelligence adds `RAPID_REPEAT` and the risk is about 68/100, so it is **Flagged**.
   - After a pause, the risk is about 50/100 (medium), so it is **Approval required**.

   Open the explanation: the rule results, the AI-Powered Risk Intelligence signals and "what looked unusual". The ₹1,200 is **on hold** in the balance bar.
4. To guarantee a flag, choose **Someone else: enter a UPI ID** and pay **₹4,500 to `quickcerts@examplebank`** for Certification fees. An unregistered payee and a large spend on activation day give a risk of about 63/100, so it is **Flagged**.

## 4. Institutional approval (1.5 min) · `admin.dit`

1. **Overview** shows the KPIs, utilisation by purpose and the decision mix.
2. **Approvals** lists the flagged payment with the risk meter, merchant facts and the grant balance. Add a note and **Approve and pay**. The note stays off-chain; only its hash goes on DRUNIX.
3. Optional, under **Students & credentials**:
   - **Revoke** Ananya's credential. Her next payment is rejected with `CREDENTIAL_REVOKED`.
   - Create a grant for **Meera** and show her eligibility failing, with only the criteria check failing.

## 5. Shared, tamper-evident audit (1.5 min) · `auditor`

1. The sponsor sees programme totals and pseudonymous ledger events. There are no names anywhere.
2. **Verify ledger integrity**: every block's hash link and endorsement signature checks out.
3. Select a **UtilisationRecorded** event and choose **Verify payment record**. The off-chain decision record, review note hash and UPI reference hash are recomputed and match the chain.
4. Tamper demo (terminal):
   - Edit any amount in `services/api/.data/ledger.jsonl`.
   - Click **Verify ledger integrity** again. It reports **Tampering detected at block N**.
   - Reset the demo afterwards.

## 6. Close (30 s)

"Verify who is eligible. Define how the grant may be used. Validate each transaction. Explain risk decisions. Track utilisation transparently. Keep a shared trust record — with personal data private and payments on existing regulated rails."
