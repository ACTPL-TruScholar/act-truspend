package contract

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/v2/pkg/cid"
	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
	"github.com/hyperledger/fabric-protos-go-apiv2/ledger/queryresult"
	"google.golang.org/protobuf/types/known/timestamppb"
)

// Synthetic fixtures only: no real people, institutions or identifiers.
const (
	testDID          = "did:web:issuer.test.truspend.local"
	testGrantID      = "GRANT-TEST0001"
	testInstitution  = "INST-TEST01"
	otherInstitution = "INST-TEST02"
	testProgram      = "PROGRAM-TEST"
	testValidFrom    = "2026-10-01T00:00:00.000Z"
	testValidUntil   = "2027-04-01T00:00:00.000Z"
	testAmount       = int64(1_000_000)
	testNowString    = "2026-10-05T10:30:00.000Z"
)

var (
	testNow        = time.Date(2026, 10, 5, 10, 30, 0, 0, time.UTC)
	validFromTime  = time.Date(2026, 10, 1, 0, 0, 0, 0, time.UTC)
	validUntilTime = time.Date(2027, 4, 1, 0, 0, 0, 0, time.UTC)
)

func hashOf(c string) string { return strings.Repeat(c, 64) }

type obj = map[string]any

// absent marks a field to remove in with().
type absentField struct{}

var absent absentField

// with returns a shallow copy of o with key set to value (or removed).
func with(o obj, key string, value any) obj {
	c := make(obj, len(o))
	for k, v := range o {
		c[k] = v
	}
	if _, ok := value.(absentField); ok {
		delete(c, key)
	} else {
		c[key] = value
	}
	return c
}

var testBBSKey = "zUC7" + strings.Repeat("B", 130)

func issuerArgs() obj {
	return obj{
		"did":          testDID,
		"name":         "Test Issuer Institute",
		"publicKeyJwk": obj{"kty": "OKP", "crv": "Ed25519", "x": strings.Repeat("A", 43)},
		// Shape of a BLS12-381 G2 Multikey (BBS+ issuer key).
		"bbsPublicKeyMultibase": testBBSKey,
	}
}

func grantArgs(grantID, institutionID string) obj {
	return obj{
		"grantId":           grantID,
		"programRef":        testProgram,
		"institutionId":     institutionID,
		"beneficiaryRef":    hashOf("b"),
		"amountPaise":       testAmount,
		"currency":          "INR",
		"validFrom":         testValidFrom,
		"validUntil":        testValidUntil,
		"consentPolicyHash": hashOf("c"),
	}
}

func activateArgs(grantID string) obj {
	return obj{
		"grantId":          grantID,
		"presentationHash": hashOf("a"),
		"issuerDid":        testDID,
		"termsHash":        hashOf("7"),
	}
}

func decisionArgs(txnRef, grantID, decision string, amount int64) obj {
	return obj{
		"txnRef":       txnRef,
		"grantId":      grantID,
		"amountPaise":  amount,
		"category":     "ONLINE_COURSE",
		"merchantId":   "MER-TEST01",
		"decision":     decision,
		"riskScore":    12,
		"reasonCodes":  []string{"CATEGORY_PERMITTED", "WITHIN_LIMITS"},
		"decisionHash": hashOf("d"),
	}
}

func reviewArgs(txnRef, outcome string) obj {
	return obj{"txnRef": txnRef, "outcome": outcome, "reviewerRef": "REVIEWER:TEST-01", "noteHash": hashOf("e")}
}

func utilisationArgs(txnRef string) obj {
	return obj{"txnRef": txnRef, "paymentRefHash": hashOf("f")}
}

func statusArgs(grantID, status string) obj {
	return obj{"grantId": grantID, "status": status, "reason": "Synthetic test reason"}
}

func consentArgs(grantID string, version int64) obj {
	return obj{"grantId": grantID, "consentVersion": version, "consentPolicyHash": hashOf("9")}
}

// txFunc is a contract method expression, e.g. (*TruSpendContract).GetGrant.
type txFunc func(*TruSpendContract, contractapi.TransactionContextInterface, string) (string, error)

var (
	fnRegisterIssuer      txFunc = (*TruSpendContract).RegisterIssuer
	fnRevokeIssuer        txFunc = (*TruSpendContract).RevokeIssuer
	fnCreateGrant         txFunc = (*TruSpendContract).CreateGrant
	fnUpdateConsentPolicy txFunc = (*TruSpendContract).UpdateConsentPolicy
	fnActivateGrant       txFunc = (*TruSpendContract).ActivateGrant
	fnRecordDecision      txFunc = (*TruSpendContract).RecordDecision
	fnRecordReview        txFunc = (*TruSpendContract).RecordReview
	fnRecordUtilisation   txFunc = (*TruSpendContract).RecordUtilisation
	fnUpdateGrantStatus   txFunc = (*TruSpendContract).UpdateGrantStatus
	fnGetIssuer           txFunc = (*TruSpendContract).GetIssuer
	fnGetGrant            txFunc = (*TruSpendContract).GetGrant
	fnGetDecision         txFunc = (*TruSpendContract).GetDecision
	fnListDecisions       txFunc = (*TruSpendContract).ListDecisionsByGrant
	fnGetGrantHistory     txFunc = (*TruSpendContract).GetGrantHistory
)

// env runs transactions against a fakeStub, committing on success and
// rolling back on error, as the Fabric peer would.
type env struct {
	t          *testing.T
	stub       *fakeStub
	cc         *TruSpendContract
	now        time.Time
	seq        int
	lastTxID   string
	lastEvents []fakeEvent
	issuerDone bool
}

func newEnv(t *testing.T) *env {
	t.Helper()
	return &env{t: t, stub: newFakeStub(), cc: NewContract(), now: testNow}
}

func toArg(t *testing.T, input any) string {
	t.Helper()
	if s, ok := input.(string); ok {
		return s
	}
	b, err := json.Marshal(input)
	if err != nil {
		t.Fatalf("marshal input: %v", err)
	}
	return string(b)
}

func (e *env) invoke(id cid.ClientIdentity, fn txFunc, input any) (string, error) {
	e.t.Helper()
	e.seq++
	e.lastTxID = fmt.Sprintf("%064x", e.seq)
	e.stub.beginTx(e.lastTxID, e.now)
	out, err := fn(e.cc, &fakeContext{stub: e.stub, ci: id}, toArg(e.t, input))
	e.lastEvents = e.stub.events
	if err != nil {
		e.stub.rollback()
		if out != "" {
			e.t.Fatalf("failed call returned output %q", out)
		}
	} else {
		e.stub.commit()
	}
	return out, err
}

func (e *env) must(id cid.ClientIdentity, fn txFunc, input any) string {
	e.t.Helper()
	out, err := e.invoke(id, fn, input)
	if err != nil {
		e.t.Fatalf("unexpected error: %v", err)
	}
	return out
}

func (e *env) expect(id cid.ClientIdentity, fn txFunc, input any, want Code) error {
	e.t.Helper()
	_, err := e.invoke(id, fn, input)
	requireCode(e.t, err, want)
	return err
}

func requireCode(t *testing.T, err error, want Code) {
	t.Helper()
	if want == "" {
		if err != nil {
			t.Fatalf("expected success, got %v", err)
		}
		return
	}
	if err == nil {
		t.Fatalf("expected %s, got success", want)
	}
	if got := ErrorCode(err); got != want {
		t.Fatalf("expected %s, got %v", want, err)
	}
	if !strings.HasPrefix(err.Error(), string(want)+": ") {
		t.Fatalf("error %q is not in \"<CODE>: <message>\" form", err.Error())
	}
}

func (e *env) setupIssuer() {
	e.t.Helper()
	if !e.issuerDone {
		e.must(operatorIdentity(), fnRegisterIssuer, issuerArgs())
		e.issuerDone = true
	}
}

func (e *env) setupGrant(grantID string) {
	e.t.Helper()
	e.setupIssuer()
	e.must(operatorIdentity(), fnCreateGrant, grantArgs(grantID, testInstitution))
}

func (e *env) setupActiveGrant(grantID string) {
	e.t.Helper()
	e.setupGrant(grantID)
	e.must(operatorIdentity(), fnActivateGrant, activateArgs(grantID))
}

// grantInStatus creates grantID and moves it to status.
func (e *env) grantInStatus(grantID, status string) {
	e.t.Helper()
	op := operatorIdentity()
	e.setupGrant(grantID)
	switch status {
	case GrantStatusPendingEligibility:
	case GrantStatusActive:
		e.must(op, fnActivateGrant, activateArgs(grantID))
	case GrantStatusSuspended:
		e.must(op, fnActivateGrant, activateArgs(grantID))
		e.must(op, fnUpdateGrantStatus, statusArgs(grantID, GrantStatusSuspended))
	case GrantStatusClosed:
		e.must(op, fnUpdateGrantStatus, statusArgs(grantID, GrantStatusClosed))
	case GrantStatusExpired:
		saved := e.now
		e.now = validUntilTime
		e.must(op, fnUpdateGrantStatus, statusArgs(grantID, GrantStatusExpired))
		e.now = saved
	default:
		e.t.Fatalf("unknown status %s", status)
	}
}

func (e *env) grant(grantID string) Grant {
	e.t.Helper()
	return decode[Grant](e.t, e.must(auditorIdentity(), fnGetGrant, grantID))
}

func (e *env) decision(txnRef string) Decision {
	e.t.Helper()
	return decode[Decision](e.t, e.must(auditorIdentity(), fnGetDecision, txnRef))
}

func decode[T any](t *testing.T, s string) T {
	t.Helper()
	var v T
	dec := json.NewDecoder(strings.NewReader(s))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&v); err != nil {
		t.Fatalf("decode %T from %s: %v", v, s, err)
	}
	return v
}

// objectKeys returns the top-level keys of a JSON object in document order.
func objectKeys(t *testing.T, raw []byte) []string {
	t.Helper()
	dec := json.NewDecoder(bytes.NewReader(raw))
	tok, err := dec.Token()
	if err != nil || tok != json.Delim('{') {
		t.Fatalf("not a JSON object: %s", raw)
	}
	var keys []string
	for dec.More() {
		k, err := dec.Token()
		if err != nil {
			t.Fatal(err)
		}
		keys = append(keys, k.(string))
		var skip json.RawMessage
		if err := dec.Decode(&skip); err != nil {
			t.Fatal(err)
		}
	}
	return keys
}

func field(t *testing.T, raw []byte, key string) json.RawMessage {
	t.Helper()
	var m map[string]json.RawMessage
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatal(err)
	}
	v, ok := m[key]
	if !ok {
		t.Fatalf("field %q missing in %s", key, raw)
	}
	return v
}

func requireEvent(t *testing.T, e *env, name string) Event {
	t.Helper()
	if len(e.lastEvents) != 1 {
		t.Fatalf("expected exactly one event, got %d", len(e.lastEvents))
	}
	ev := e.lastEvents[0]
	if ev.name != name {
		t.Fatalf("event name = %q, want %q", ev.name, name)
	}
	var payload Event
	if err := json.Unmarshal(ev.payload, &payload); err != nil {
		t.Fatal(err)
	}
	return payload
}

// ---------------------------------------------------------------------------
// End-to-end flows
// ---------------------------------------------------------------------------

func TestHappyPath(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()

	// The BBS+ key is required but nullable, and must be a BLS12-381 G2 Multikey.
	other := with(issuerArgs(), "did", "did:web:other.test.truspend.local")
	missing := with(other, "name", "No BBS key")
	delete(missing, "bbsPublicKeyMultibase")
	e.expect(op, fnRegisterIssuer, missing, CodeInvalidArgument)
	e.expect(op, fnRegisterIssuer, with(other, "bbsPublicKeyMultibase", "z6Mk-not-bbs"), CodeInvalidArgument)
	withoutBBS := decode[Issuer](t, e.must(op, fnRegisterIssuer, with(other, "bbsPublicKeyMultibase", nil)))
	if withoutBBS.BBSPublicKey != nil {
		t.Fatalf("bbsPublicKeyMultibase = %v, want null", *withoutBBS.BBSPublicKey)
	}

	issuer := decode[Issuer](t, e.must(op, fnRegisterIssuer, issuerArgs()))
	want := Issuer{
		DocType: "issuer", DID: testDID, Name: "Test Issuer Institute",
		PublicKeyJWK: PublicKeyJWK{Kty: "OKP", Crv: "Ed25519", X: strings.Repeat("A", 43)},
		BBSPublicKey: &testBBSKey,
		Status:       "ACTIVE", RegisteredBy: "operator", RegisteredAt: testNowString, UpdatedAt: testNowString,
	}
	if !reflect.DeepEqual(issuer, want) {
		t.Fatalf("issuer = %+v, want %+v", issuer, want)
	}
	requireEvent(t, e, EventIssuerRegistered)

	g := decode[Grant](t, e.must(op, fnCreateGrant, grantArgs(testGrantID, testInstitution)))
	if g.Status != GrantStatusPendingEligibility || g.ConsentVersion != 1 || g.UtilisedPaise != 0 ||
		g.CreatedBy != "operator" || g.Eligibility != nil || g.StudentConsent != nil ||
		g.AmountPaise != testAmount || g.Currency != "INR" || g.CreatedAt != testNowString {
		t.Fatalf("unexpected new grant: %+v", g)
	}
	requireEvent(t, e, EventGrantCreated)

	e.now = testNow.Add(time.Hour)
	later := formatTimestamp(e.now)
	g = decode[Grant](t, e.must(op, fnActivateGrant, activateArgs(testGrantID)))
	if g.Status != GrantStatusActive || g.UpdatedAt != later || g.CreatedAt != testNowString {
		t.Fatalf("unexpected activated grant: %+v", g)
	}
	if *g.Eligibility != (Eligibility{PresentationHash: hashOf("a"), IssuerDID: testDID, VerifiedAt: later}) {
		t.Fatalf("eligibility = %+v", *g.Eligibility)
	}
	if *g.StudentConsent != (StudentConsent{TermsHash: hashOf("7"), AcceptedAt: later}) {
		t.Fatalf("studentConsent = %+v", *g.StudentConsent)
	}
	requireEvent(t, e, EventGrantActivated)

	d := decode[Decision](t, e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 200_000)))
	if d.Decision != DecisionApproved || d.RiskScore == nil || *d.RiskScore != 12 || d.Review != nil ||
		d.Utilisation != nil || d.DecidedAt != later || d.MerchantID != "MER-TEST01" ||
		!reflect.DeepEqual(d.ReasonCodes, []string{"CATEGORY_PERMITTED", "WITHIN_LIMITS"}) {
		t.Fatalf("unexpected decision: %+v", d)
	}
	requireEvent(t, e, EventTransactionDecided)

	res := decode[UtilisationResult](t, e.must(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001")))
	wantUtil := Utilisation{PaymentRefHash: hashOf("f"), AmountPaise: 200_000, BalanceAfterPaise: 800_000, RecordedAt: later}
	if res.Decision.Utilisation == nil || *res.Decision.Utilisation != wantUtil {
		t.Fatalf("utilisation = %+v, want %+v", res.Decision.Utilisation, wantUtil)
	}
	if res.Grant.UtilisedPaise != 200_000 {
		t.Fatalf("utilisedPaise = %d", res.Grant.UtilisedPaise)
	}
	requireEvent(t, e, EventUtilisationRecorded)

	// Query views agree with the write results.
	if g := e.grant(testGrantID); g.UtilisedPaise != 200_000 || g.AmountPaise-g.UtilisedPaise != 800_000 {
		t.Fatalf("balance after utilisation: %+v", g)
	}
	if d := e.decision("TXN-TEST0001"); d.Utilisation == nil || d.Utilisation.BalanceAfterPaise != 800_000 {
		t.Fatalf("decision after utilisation: %+v", d)
	}
	if got := decode[Issuer](t, e.must(auditorIdentity(), fnGetIssuer, testDID)); !reflect.DeepEqual(got, want) {
		t.Fatalf("GetIssuer = %+v", got)
	}
}

func TestFlaggedReviewApprovedThenUtilise(t *testing.T) {
	for _, decision := range []string{DecisionFlagged, DecisionApprovalRequired} {
		t.Run(decision, func(t *testing.T) {
			e := newEnv(t)
			op := operatorIdentity()
			e.setupActiveGrant(testGrantID)
			e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, decision, 300_000))

			// Not yet approved: utilisation is refused.
			e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001"), CodeInvalidState)

			d := decode[Decision](t, e.must(institutionIdentity(testInstitution), fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved)))
			wantReview := Review{Outcome: ReviewApproved, ReviewerRef: "REVIEWER:TEST-01", NoteHash: hashOf("e"), ReviewedAt: testNowString}
			if d.Review == nil || *d.Review != wantReview || d.Decision != decision {
				t.Fatalf("review = %+v", d.Review)
			}
			requireEvent(t, e, EventTransactionReviewed)

			res := decode[UtilisationResult](t, e.must(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001")))
			if res.Grant.UtilisedPaise != 300_000 || res.Decision.Utilisation.BalanceAfterPaise != 700_000 {
				t.Fatalf("unexpected utilisation result: %+v", res)
			}
		})
	}
}

func TestReviewRejectedBlocksUtilisation(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.setupActiveGrant(testGrantID)
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 100_000))
	d := decode[Decision](t, e.must(op, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewRejected)))
	if d.Review == nil || d.Review.Outcome != ReviewRejected {
		t.Fatalf("review = %+v", d.Review)
	}
	e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001"), CodeInvalidState)
	if g := e.grant(testGrantID); g.UtilisedPaise != 0 {
		t.Fatalf("grant debited after rejected review: %+v", g)
	}
}

func TestInsufficientBalance(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.setupActiveGrant(testGrantID)

	// An APPROVED decision above the balance is refused...
	e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, testAmount+1), CodeInsufficientBalance)
	// ...but the whole balance may be approved, and non-approved decisions are recorded regardless.
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0002", testGrantID, DecisionApproved, testAmount))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0003", testGrantID, DecisionFlagged, testAmount+1))

	// Two approvals that individually fit but together exceed the grant.
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0004", testGrantID, DecisionApproved, 600_000))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0005", testGrantID, DecisionApproved, 600_000))
	e.must(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0004"))
	e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0005"), CodeInsufficientBalance)
	e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0002"), CodeInsufficientBalance)

	// A review approval is subject to the same balance check.
	e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0003", ReviewApproved), CodeInsufficientBalance)
	e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0006", testGrantID, DecisionApproved, 400_001), CodeInsufficientBalance)
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0007", testGrantID, DecisionApproved, 400_000))

	if g := e.grant(testGrantID); g.UtilisedPaise != 600_000 {
		t.Fatalf("utilisedPaise = %d, want 600000", g.UtilisedPaise)
	}
}

func TestValidityWindow(t *testing.T) {
	op := operatorIdentity()
	cases := []struct {
		name string
		run  func(e *env) error
		want Code
	}{
		{"activate at validUntil", func(e *env) error {
			e.setupGrant(testGrantID)
			e.now = validUntilTime
			_, err := e.invoke(op, fnActivateGrant, activateArgs(testGrantID))
			return err
		}, CodeGrantExpired},
		{"activate 1ms before validUntil", func(e *env) error {
			e.setupGrant(testGrantID)
			e.now = validUntilTime.Add(-time.Millisecond)
			_, err := e.invoke(op, fnActivateGrant, activateArgs(testGrantID))
			return err
		}, ""},
		{"approved decision after validUntil", func(e *env) error {
			e.setupActiveGrant(testGrantID)
			e.now = validUntilTime.Add(time.Hour)
			_, err := e.invoke(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1))
			return err
		}, CodeGrantExpired},
		{"approved decision before validFrom", func(e *env) error {
			e.now = validFromTime.Add(-24 * time.Hour)
			e.setupActiveGrant(testGrantID)
			_, err := e.invoke(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1))
			return err
		}, CodeGrantExpired},
		{"approved decision at validFrom", func(e *env) error {
			e.now = validFromTime
			e.setupActiveGrant(testGrantID)
			_, err := e.invoke(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1))
			return err
		}, ""},
		{"rejected decision after validUntil is still recorded", func(e *env) error {
			e.setupActiveGrant(testGrantID)
			e.now = validUntilTime.Add(time.Hour)
			_, err := e.invoke(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionRejected, 1))
			return err
		}, ""},
		{"utilisation after validUntil", func(e *env) error {
			e.setupActiveGrant(testGrantID)
			e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1))
			e.now = validUntilTime
			_, err := e.invoke(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001"))
			return err
		}, CodeGrantExpired},
		{"review approval after validUntil", func(e *env) error {
			e.setupActiveGrant(testGrantID)
			e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 1))
			e.now = validUntilTime
			_, err := e.invoke(op, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved))
			return err
		}, CodeGrantExpired},
		{"review rejection after validUntil", func(e *env) error {
			e.setupActiveGrant(testGrantID)
			e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 1))
			e.now = validUntilTime
			_, err := e.invoke(op, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewRejected))
			return err
		}, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			requireCode(t, tc.run(newEnv(t)), tc.want)
		})
	}
}

func TestIssuerLifecycle(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	revoke := obj{"did": testDID, "reason": "Synthetic revocation"}

	e.expect(op, fnRevokeIssuer, revoke, CodeNotFound)
	e.setupIssuer()
	e.expect(op, fnRegisterIssuer, issuerArgs(), CodeAlreadyExists)

	e.setupGrant(testGrantID)
	e.now = testNow.Add(time.Minute)
	revoked := decode[Issuer](t, e.must(op, fnRevokeIssuer, revoke))
	if revoked.Status != IssuerStatusRevoked || revoked.UpdatedAt != formatTimestamp(e.now) || revoked.RegisteredAt != testNowString {
		t.Fatalf("revoked issuer = %+v", revoked)
	}
	requireEvent(t, e, EventIssuerRevoked)
	e.expect(op, fnRevokeIssuer, revoke, CodeInvalidState)

	// A revoked issuer, or an unknown one, cannot vouch for eligibility.
	e.expect(op, fnActivateGrant, activateArgs(testGrantID), CodeIssuerNotTrusted)
	e.expect(op, fnActivateGrant, with(activateArgs(testGrantID), "issuerDid", "did:web:unknown.test.truspend.local"), CodeIssuerNotTrusted)
	if g := e.grant(testGrantID); g.Status != GrantStatusPendingEligibility {
		t.Fatalf("grant activated with untrusted issuer: %+v", g)
	}

	// Re-registering a revoked issuer creates it afresh with status ACTIVE.
	e.now = testNow.Add(2 * time.Minute)
	again := decode[Issuer](t, e.must(op, fnRegisterIssuer, with(issuerArgs(), "name", "Test Issuer Institute (re-registered)")))
	if again.Status != IssuerStatusActive || again.RegisteredAt != formatTimestamp(e.now) || again.Name != "Test Issuer Institute (re-registered)" {
		t.Fatalf("re-registered issuer = %+v", again)
	}
	e.must(op, fnActivateGrant, activateArgs(testGrantID))
}

// ---------------------------------------------------------------------------
// Access control
// ---------------------------------------------------------------------------

type writeCall struct {
	name  string
	fn    txFunc
	input obj
}

// writeCalls returns one valid call per write function, against a state set
// up by setupForWrites.
func writeCalls() []writeCall {
	return []writeCall{
		{"RegisterIssuer", fnRegisterIssuer, with(issuerArgs(), "did", "did:web:second.test.truspend.local")},
		{"RevokeIssuer", fnRevokeIssuer, obj{"did": testDID, "reason": "Synthetic revocation"}},
		{"CreateGrant", fnCreateGrant, grantArgs("GRANT-TEST0002", testInstitution)},
		{"UpdateConsentPolicy", fnUpdateConsentPolicy, consentArgs(testGrantID, 2)},
		{"ActivateGrant", fnActivateGrant, activateArgs("GRANT-TEST0003")},
		{"RecordDecision", fnRecordDecision, decisionArgs("TXN-TEST0009", testGrantID, DecisionApproved, 1)},
		{"RecordReview", fnRecordReview, reviewArgs("TXN-TEST0002", ReviewApproved)},
		{"RecordUtilisation", fnRecordUtilisation, utilisationArgs("TXN-TEST0001")},
		{"UpdateGrantStatus", fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusSuspended)},
	}
}

func setupForWrites(e *env) {
	op := operatorIdentity()
	e.setupActiveGrant(testGrantID)
	e.setupGrant("GRANT-TEST0003")
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0002", testGrantID, DecisionFlagged, 1))
}

func TestAccessControlByRole(t *testing.T) {
	operatorOnly := map[string]bool{
		"RegisterIssuer": true, "RevokeIssuer": true, "ActivateGrant": true,
		"RecordDecision": true, "RecordUtilisation": true,
	}
	identities := []struct {
		name    string
		id      cid.ClientIdentity
		allowed func(fn string) bool
	}{
		{"operator", operatorIdentity(), func(string) bool { return true }},
		{"institution own", institutionIdentity(testInstitution), func(fn string) bool { return !operatorOnly[fn] }},
		{"institution other", institutionIdentity(otherInstitution), func(string) bool { return false }},
		{"auditor", auditorIdentity(), func(string) bool { return false }},
		{"no role", identityWith(map[string]string{}), func(string) bool { return false }},
		{"empty role", identityWith(map[string]string{AttrRole: ""}), func(string) bool { return false }},
		{"unknown role", identityWith(map[string]string{AttrRole: "admin"}), func(string) bool { return false }},
		{"wrong-case role", identityWith(map[string]string{AttrRole: "Operator"}), func(string) bool { return false }},
		{"institution without institutionId", identityWith(map[string]string{AttrRole: "institution"}), func(string) bool { return false }},
		{"institution with malformed institutionId", identityWith(map[string]string{AttrRole: "institution", AttrInstitutionID: "X"}), func(string) bool { return false }},
		{"attribute read error", &fakeIdentity{err: errors.New("boom")}, func(string) bool { return false }},
		{"nil identity", nil, func(string) bool { return false }},
		{"typed nil identity", (*cid.ClientID)(nil), func(string) bool { return false }},
	}
	for _, id := range identities {
		for _, call := range writeCalls() {
			t.Run(id.name+"/"+call.name, func(t *testing.T) {
				e := newEnv(t)
				setupForWrites(e)
				before := len(e.stub.state)
				want := CodeAccessDenied
				if id.allowed(call.name) {
					want = ""
				}
				e.expect(id.id, call.fn, call.input, want)
				if want != "" && len(e.stub.state) != before {
					t.Fatal("denied call changed world state")
				}
			})
		}
	}
}

func TestAccessDeniedBeforeValidation(t *testing.T) {
	e := newEnv(t)
	e.expect(auditorIdentity(), fnCreateGrant, "not json", CodeAccessDenied)
	e.expect(institutionIdentity(testInstitution), fnRecordDecision, "{}", CodeAccessDenied)
}

func TestInstitutionScope(t *testing.T) {
	e := newEnv(t)
	own := institutionIdentity(testInstitution)
	other := institutionIdentity(otherInstitution)
	op := operatorIdentity()

	g := decode[Grant](t, e.must(own, fnCreateGrant, grantArgs(testGrantID, testInstitution)))
	if g.CreatedBy != "institution" {
		t.Fatalf("createdBy = %q", g.CreatedBy)
	}
	e.expect(other, fnCreateGrant, grantArgs("GRANT-TEST0002", testInstitution), CodeAccessDenied)
	e.expect(own, fnCreateGrant, grantArgs("GRANT-TEST0002", otherInstitution), CodeAccessDenied)

	e.setupIssuer()
	e.must(op, fnActivateGrant, activateArgs(testGrantID))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 1))

	e.expect(other, fnUpdateConsentPolicy, consentArgs(testGrantID, 2), CodeAccessDenied)
	e.expect(other, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved), CodeAccessDenied)
	e.expect(other, fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusSuspended), CodeAccessDenied)

	e.must(own, fnUpdateConsentPolicy, consentArgs(testGrantID, 2))
	e.must(own, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved))
	e.must(own, fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusSuspended))
}

func TestQueriesOpenToAllRoles(t *testing.T) {
	e := newEnv(t)
	setupForWrites(e)
	queries := []struct {
		fn  txFunc
		arg string
	}{
		{fnGetIssuer, testDID},
		{fnGetGrant, testGrantID},
		{fnGetDecision, "TXN-TEST0001"},
		{fnListDecisions, testGrantID},
		{fnGetGrantHistory, testGrantID},
	}
	for _, id := range []cid.ClientIdentity{operatorIdentity(), institutionIdentity(testInstitution), institutionIdentity(otherInstitution), auditorIdentity()} {
		for _, q := range queries {
			if _, err := e.invoke(id, q.fn, q.arg); err != nil {
				t.Fatalf("query denied: %v", err)
			}
			if len(e.lastEvents) != 0 {
				t.Fatal("query emitted an event")
			}
		}
	}
	for _, q := range queries {
		e.expect(identityWith(map[string]string{}), q.fn, q.arg, CodeAccessDenied)
	}
}

// ---------------------------------------------------------------------------
// Argument validation
// ---------------------------------------------------------------------------

func TestInvalidArguments(t *testing.T) {
	e := newEnv(t)
	setupForWrites(e)
	op := operatorIdentity()

	grantJSON := toArg(t, grantArgs("GRANT-TEST0005", testInstitution))
	cases := []struct {
		name  string
		fn    txFunc
		input any
	}{
		// Input envelope.
		{"empty input", fnCreateGrant, ""},
		{"not JSON", fnCreateGrant, "grant"},
		{"JSON null", fnCreateGrant, "null"},
		{"JSON array", fnCreateGrant, "[]"},
		{"JSON string", fnCreateGrant, `"GRANT-TEST0005"`},
		{"truncated", fnCreateGrant, grantJSON[:len(grantJSON)-1]},
		{"trailing object", fnCreateGrant, grantJSON + "{}"},
		{"trailing garbage", fnCreateGrant, grantJSON + " x"},
		{"unknown field", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "studentName", "x")},
		{"wrong-case field", fnCreateGrant, strings.Replace(grantJSON, `"grantId"`, `"GrantId"`, 1)},
		{"duplicate field", fnCreateGrant, `{"grantId":"GRANT-TEST0006",` + grantJSON[1:]},
		{"missing field", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "consentPolicyHash", absent)},
		{"null field", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "programRef", nil)},
		// Identifiers.
		{"grantId too short", fnCreateGrant, with(grantArgs("AB", testInstitution), "grantId", "AB")},
		{"grantId too long", fnCreateGrant, grantArgs(strings.Repeat("G", 65), testInstitution)},
		{"grantId with space", fnCreateGrant, grantArgs("GRANT TEST", testInstitution)},
		{"grantId with tilde", fnCreateGrant, grantArgs("GRANT~TEST", testInstitution)},
		{"grantId not a string", fnCreateGrant, with(grantArgs("x", testInstitution), "grantId", 12345)},
		// Hashes.
		{"uppercase hash", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "beneficiaryRef", strings.Repeat("B", 64))},
		{"short hash", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "beneficiaryRef", hashOf("b")[:63])},
		{"non-hex hash", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "consentPolicyHash", hashOf("g"))},
		// Amounts and currency.
		{"zero amount", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "amountPaise", 0)},
		{"negative amount", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "amountPaise", -100)},
		{"fractional amount", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "amountPaise", 1000.5)},
		{"float-formatted amount", fnCreateGrant, strings.Replace(grantJSON, `"amountPaise":1000000`, `"amountPaise":1000000.0`, 1)},
		{"exponent amount", fnCreateGrant, strings.Replace(grantJSON, `"amountPaise":1000000`, `"amountPaise":1e6`, 1)},
		{"string amount", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "amountPaise", "1000000")},
		{"amount above 10^12", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "amountPaise", int64(1_000_000_000_001))},
		{"amount overflows int64", fnCreateGrant, strings.Replace(grantJSON, `"amountPaise":1000000`, `"amountPaise":99999999999999999999`, 1)},
		{"currency USD", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "currency", "USD")},
		{"currency lowercase", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "currency", "inr")},
		// Timestamps.
		{"timestamp without millis", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "validFrom", "2026-10-01T00:00:00Z")},
		{"timestamp with offset", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "validFrom", "2026-10-01T05:30:00.000+05:30")},
		{"timestamp date only", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "validFrom", "2026-10-01")},
		{"impossible date", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "validUntil", "2027-02-30T00:00:00.000Z")},
		{"validUntil equals validFrom", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "validUntil", testValidFrom)},
		{"validUntil before validFrom", fnCreateGrant, with(grantArgs("GRANT-TEST0005", testInstitution), "validUntil", "2026-09-30T23:59:59.999Z")},
		// Issuer fields.
		{"did without prefix", fnRegisterIssuer, with(issuerArgs(), "did", "web:issuer.test")},
		{"did with space", fnRegisterIssuer, with(issuerArgs(), "did", "did:web:issuer test")},
		{"did method only", fnRegisterIssuer, with(issuerArgs(), "did", "did:web:")},
		{"did too long", fnRegisterIssuer, with(issuerArgs(), "did", "did:web:"+strings.Repeat("a", 193))},
		{"empty name", fnRegisterIssuer, with(issuerArgs(), "name", "")},
		{"name too long", fnRegisterIssuer, with(issuerArgs(), "name", strings.Repeat("n", 201))},
		{"name too long in UTF-16 units", fnRegisterIssuer, with(issuerArgs(), "name", strings.Repeat("\U0001F393", 101))},
		{"missing jwk", fnRegisterIssuer, with(issuerArgs(), "publicKeyJwk", absent)},
		{"jwk wrong kty", fnRegisterIssuer, with(issuerArgs(), "publicKeyJwk", obj{"kty": "EC", "crv": "Ed25519", "x": strings.Repeat("A", 43)})},
		{"jwk wrong crv", fnRegisterIssuer, with(issuerArgs(), "publicKeyJwk", obj{"kty": "OKP", "crv": "X25519", "x": strings.Repeat("A", 43)})},
		{"jwk short x", fnRegisterIssuer, with(issuerArgs(), "publicKeyJwk", obj{"kty": "OKP", "crv": "Ed25519", "x": strings.Repeat("A", 42)})},
		{"jwk private member", fnRegisterIssuer, with(issuerArgs(), "publicKeyJwk", obj{"kty": "OKP", "crv": "Ed25519", "x": strings.Repeat("A", 43), "d": strings.Repeat("B", 43)})},
		{"jwk wrong-case member", fnRegisterIssuer, with(issuerArgs(), "publicKeyJwk", obj{"KTY": "OKP", "crv": "Ed25519", "x": strings.Repeat("A", 43)})},
		{"revoke empty reason", fnRevokeIssuer, obj{"did": testDID, "reason": ""}},
		// Decision fields.
		{"riskScore above 100", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "riskScore", 101)},
		{"riskScore negative", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "riskScore", -1)},
		{"riskScore fractional", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "riskScore", 12.5)},
		{"riskScore string", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "riskScore", "12")},
		{"riskScore missing", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "riskScore", absent)},
		{"reasonCodes null", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "reasonCodes", nil)},
		{"reasonCodes too many", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "reasonCodes", repeatCodes(21))},
		{"reasonCode lowercase", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "reasonCodes", []string{"within_limits"})},
		{"reasonCode null element", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "reasonCodes", []any{nil})},
		{"category lowercase", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "category", "online_course")},
		{"unknown decision", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "decision", "MAYBE")},
		{"decision amount zero", fnRecordDecision, decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 0)},
		{"merchantId too short", fnRecordDecision, with(decisionArgs("TXN-TEST0010", testGrantID, DecisionFlagged, 1), "merchantId", "M")},
		// Review, utilisation, status and consent fields.
		{"unknown outcome", fnRecordReview, with(reviewArgs("TXN-TEST0002", ReviewApproved), "outcome", "FLAGGED")},
		{"reviewerRef with space", fnRecordReview, with(reviewArgs("TXN-TEST0002", ReviewApproved), "reviewerRef", "REVIEWER TEST")},
		{"bad paymentRefHash", fnRecordUtilisation, with(utilisationArgs("TXN-TEST0001"), "paymentRefHash", "upi-ref-123")},
		{"unknown status", fnUpdateGrantStatus, statusArgs(testGrantID, "DELETED")},
		{"empty reason", fnUpdateGrantStatus, with(statusArgs(testGrantID, GrantStatusSuspended), "reason", "")},
		{"reason too long", fnUpdateGrantStatus, with(statusArgs(testGrantID, GrantStatusSuspended), "reason", strings.Repeat("r", 201))},
		{"consentVersion zero", fnUpdateConsentPolicy, consentArgs(testGrantID, 0)},
		{"consentVersion fractional", fnUpdateConsentPolicy, with(consentArgs(testGrantID, 2), "consentVersion", 2.5)},
		{"activate bad issuerDid", fnActivateGrant, with(activateArgs("GRANT-TEST0003"), "issuerDid", "issuer")},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			e.t = t
			before := len(e.stub.state)
			e.expect(op, tc.fn, tc.input, CodeInvalidArgument)
			if len(e.stub.state) != before {
				t.Fatal("invalid input changed state")
			}
		})
	}

	queryCases := []struct {
		name string
		fn   txFunc
		arg  string
	}{
		{"GetIssuer malformed did", fnGetIssuer, "issuer"},
		{"GetGrant malformed id", fnGetGrant, "GRANT TEST"},
		{"GetGrant empty id", fnGetGrant, ""},
		{"GetDecision malformed ref", fnGetDecision, "T"},
		{"ListDecisionsByGrant malformed id", fnListDecisions, "GRANT\x00TEST"},
		{"GetGrantHistory malformed id", fnGetGrantHistory, "GRANT~TEST"},
	}
	for _, tc := range queryCases {
		t.Run(tc.name, func(t *testing.T) {
			e.t = t
			e.expect(auditorIdentity(), tc.fn, tc.arg, CodeInvalidArgument)
		})
	}
}

func repeatCodes(n int) []string {
	codes := make([]string, n)
	for i := range codes {
		codes[i] = "WITHIN_LIMITS"
	}
	return codes
}

func TestValidBoundaryArguments(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.must(op, fnRegisterIssuer, with(with(issuerArgs(), "did", "did:web:"+strings.Repeat("a", 192)), "name", strings.Repeat("\U0001F393", 100)))
	e.must(op, fnRegisterIssuer, with(with(issuerArgs(), "did", "did:key:z6MkTestKey%3A01:part"), "name", strings.Repeat("n", 200)))
	e.setupIssuer()
	e.must(op, fnCreateGrant, with(grantArgs("GRANT-MIN", testInstitution), "amountPaise", 1))
	e.must(op, fnCreateGrant, with(grantArgs(strings.Repeat("G", 64), testInstitution), "amountPaise", int64(1_000_000_000_000)))
	e.setupActiveGrant(testGrantID)

	d := decode[Decision](t, e.must(op, fnRecordDecision, with(with(decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 1), "riskScore", nil), "reasonCodes", []string{})))
	if d.RiskScore != nil || d.ReasonCodes == nil || len(d.ReasonCodes) != 0 {
		t.Fatalf("decision = %+v", d)
	}
	raw := []byte(e.must(auditorIdentity(), fnGetDecision, "TXN-TEST0001"))
	if string(field(t, raw, "riskScore")) != "null" || string(field(t, raw, "reasonCodes")) != "[]" {
		t.Fatalf("null/empty values not preserved: %s", raw)
	}
	e.must(op, fnRecordDecision, with(decisionArgs("TXN-TEST0002", testGrantID, DecisionApproved, 1), "riskScore", 0))
	e.must(op, fnRecordDecision, with(decisionArgs("TXN-TEST0003", testGrantID, DecisionRejected, 1), "riskScore", 100))
	e.must(op, fnRecordDecision, with(with(decisionArgs("TXN-TEST0004", testGrantID, DecisionRejected, 1), "reasonCodes", repeatCodes(20)), "merchantId", "UNREGISTERED"))
	// Whitespace around the JSON document is accepted.
	e.must(op, fnRecordDecision, "\n  "+toArg(t, decisionArgs("TXN-TEST0005", testGrantID, DecisionRejected, 1))+"  \n")
}

// ---------------------------------------------------------------------------
// State rules
// ---------------------------------------------------------------------------

func TestConsentVersionMustIncrement(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.expect(op, fnUpdateConsentPolicy, consentArgs(testGrantID, 2), CodeNotFound)
	e.setupGrant(testGrantID)

	e.expect(op, fnUpdateConsentPolicy, consentArgs(testGrantID, 1), CodeInvalidState)
	e.expect(op, fnUpdateConsentPolicy, consentArgs(testGrantID, 3), CodeInvalidState)
	g := decode[Grant](t, e.must(op, fnUpdateConsentPolicy, consentArgs(testGrantID, 2)))
	if g.ConsentVersion != 2 || g.ConsentPolicyHash != hashOf("9") {
		t.Fatalf("grant = %+v", g)
	}
	requireEvent(t, e, EventConsentPolicyUpdated)
	e.expect(op, fnUpdateConsentPolicy, consentArgs(testGrantID, 2), CodeInvalidState)
	e.must(op, fnUpdateConsentPolicy, with(consentArgs(testGrantID, 3), "consentPolicyHash", hashOf("8")))

	e.must(op, fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusClosed))
	e.expect(op, fnUpdateConsentPolicy, consentArgs(testGrantID, 4), CodeInvalidState)

	e.grantInStatus("GRANT-TEST0002", GrantStatusExpired)
	e.expect(op, fnUpdateConsentPolicy, consentArgs("GRANT-TEST0002", 2), CodeInvalidState)
	e.grantInStatus("GRANT-TEST0003", GrantStatusSuspended)
	e.must(op, fnUpdateConsentPolicy, consentArgs("GRANT-TEST0003", 2))
}

func TestStatusTransitions(t *testing.T) {
	statuses := []string{GrantStatusPendingEligibility, GrantStatusActive, GrantStatusSuspended, GrantStatusClosed, GrantStatusExpired}
	type tc struct {
		from, to    string
		afterExpiry bool
		want        Code
	}
	cases := []tc{
		{GrantStatusActive, GrantStatusSuspended, false, ""},
		{GrantStatusActive, GrantStatusClosed, false, ""},
		{GrantStatusActive, GrantStatusExpired, false, CodeInvalidState},
		{GrantStatusActive, GrantStatusExpired, true, ""},
		{GrantStatusActive, GrantStatusActive, false, CodeInvalidState},
		{GrantStatusActive, GrantStatusPendingEligibility, false, CodeInvalidState},
		{GrantStatusActive, GrantStatusSuspended, true, ""},
		{GrantStatusActive, GrantStatusClosed, true, ""},
		{GrantStatusSuspended, GrantStatusActive, false, ""},
		{GrantStatusSuspended, GrantStatusActive, true, CodeGrantExpired},
		{GrantStatusSuspended, GrantStatusClosed, false, ""},
		{GrantStatusSuspended, GrantStatusExpired, false, CodeInvalidState},
		{GrantStatusSuspended, GrantStatusExpired, true, ""},
		{GrantStatusSuspended, GrantStatusSuspended, false, CodeInvalidState},
		{GrantStatusSuspended, GrantStatusPendingEligibility, false, CodeInvalidState},
		{GrantStatusPendingEligibility, GrantStatusClosed, false, ""},
		{GrantStatusPendingEligibility, GrantStatusExpired, false, CodeInvalidState},
		{GrantStatusPendingEligibility, GrantStatusExpired, true, ""},
		{GrantStatusPendingEligibility, GrantStatusActive, false, CodeInvalidState},
		{GrantStatusPendingEligibility, GrantStatusSuspended, false, CodeInvalidState},
		{GrantStatusPendingEligibility, GrantStatusPendingEligibility, false, CodeInvalidState},
	}
	for _, terminal := range []string{GrantStatusClosed, GrantStatusExpired} {
		for _, to := range statuses {
			cases = append(cases, tc{terminal, to, false, CodeInvalidState}, tc{terminal, to, true, CodeInvalidState})
		}
	}
	for _, c := range cases {
		name := fmt.Sprintf("%s to %s (after expiry %t)", c.from, c.to, c.afterExpiry)
		t.Run(name, func(t *testing.T) {
			e := newEnv(t)
			e.grantInStatus(testGrantID, c.from)
			if c.afterExpiry {
				e.now = validUntilTime
			}
			out, err := e.invoke(operatorIdentity(), fnUpdateGrantStatus, statusArgs(testGrantID, c.to))
			requireCode(t, err, c.want)
			if c.want == "" {
				if g := decode[Grant](t, out); g.Status != c.to || g.UpdatedAt != formatTimestamp(e.now) {
					t.Fatalf("grant = %+v", g)
				}
				requireEvent(t, e, EventGrantStatusChanged)
			} else if got := e.grant(testGrantID).Status; got != c.from {
				t.Fatalf("status changed to %s on failure", got)
			}
		})
	}
	t.Run("not found", func(t *testing.T) {
		newEnv(t).expect(operatorIdentity(), fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusClosed), CodeNotFound)
	})
	t.Run("EXPIRED boundary", func(t *testing.T) {
		e := newEnv(t)
		e.grantInStatus(testGrantID, GrantStatusActive)
		e.now = validUntilTime.Add(-time.Millisecond)
		e.expect(operatorIdentity(), fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusExpired), CodeInvalidState)
		e.now = validUntilTime
		e.expect(operatorIdentity(), fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusExpired), "")
	})
}

func TestNonActiveGrantBlocksSpending(t *testing.T) {
	for _, status := range []string{GrantStatusSuspended, GrantStatusClosed} {
		t.Run(status, func(t *testing.T) {
			e := newEnv(t)
			op := operatorIdentity()
			e.setupActiveGrant(testGrantID)
			e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1))
			e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0002", testGrantID, DecisionFlagged, 1))
			e.must(op, fnUpdateGrantStatus, statusArgs(testGrantID, status))

			e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0003", testGrantID, DecisionApproved, 1), CodeInvalidState)
			e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0002", ReviewApproved), CodeInvalidState)
			e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001"), CodeInvalidState)
			e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0004", testGrantID, DecisionRejected, 1))
			e.must(op, fnRecordReview, reviewArgs("TXN-TEST0002", ReviewRejected))
		})
	}
	t.Run(GrantStatusPendingEligibility, func(t *testing.T) {
		e := newEnv(t)
		op := operatorIdentity()
		e.setupGrant(testGrantID)
		e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1), CodeInvalidState)
		e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0002", testGrantID, DecisionApprovalRequired, 1))
		e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0002", ReviewApproved), CodeInvalidState)
		e.must(op, fnRecordReview, reviewArgs("TXN-TEST0002", ReviewRejected))
	})
}

func TestRecordDecisionRules(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionRejected, 1), CodeNotFound)
	e.setupActiveGrant(testGrantID)
	e.setupGrant("GRANT-TEST0002")
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionRejected, 1))
	e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionRejected, 1), CodeAlreadyExists)
	e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0001", "GRANT-TEST0002", DecisionRejected, 1), CodeAlreadyExists)
	// A grant that does not exist is reported before a duplicate txnRef.
	e.expect(op, fnRecordDecision, decisionArgs("TXN-TEST0001", "GRANT-TEST0099", DecisionRejected, 1), CodeNotFound)

	idx, err := shim.CreateCompositeKey(DecisionByGrantIndex, []string{testGrantID, "TXN-TEST0001"})
	if err != nil {
		t.Fatal(err)
	}
	if v, ok := e.stub.state[idx]; !ok || !bytes.Equal(v, []byte("{}")) {
		t.Fatalf("index entry = %v (present %t)", v, ok)
	}
}

func TestRecordReviewRules(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved), CodeNotFound)
	e.setupActiveGrant(testGrantID)
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0002", testGrantID, DecisionRejected, 1))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0003", testGrantID, DecisionFlagged, 1))

	e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved), CodeInvalidState)
	e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0002", ReviewApproved), CodeInvalidState)
	e.must(op, fnRecordReview, reviewArgs("TXN-TEST0003", ReviewRejected))
	e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0003", ReviewApproved), CodeInvalidState)
	e.expect(op, fnRecordReview, reviewArgs("TXN-TEST0003", ReviewRejected), CodeInvalidState)
}

func TestUtilisationRules(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001"), CodeNotFound)
	e.setupActiveGrant(testGrantID)
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionApproved, 1000))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0002", testGrantID, DecisionRejected, 1000))
	e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0003", testGrantID, DecisionApprovalRequired, 1000))

	e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0002"), CodeInvalidState)
	e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0003"), CodeInvalidState)

	e.must(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001"))
	e.expect(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001"), CodeAlreadyExists)
	e.expect(op, fnRecordUtilisation, with(utilisationArgs("TXN-TEST0001"), "paymentRefHash", hashOf("0")), CodeAlreadyExists)
	if g := e.grant(testGrantID); g.UtilisedPaise != 1000 {
		t.Fatalf("double utilisation debited the grant: %+v", g)
	}
}

func TestActivateGrantRules(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.setupIssuer()
	e.expect(op, fnActivateGrant, activateArgs(testGrantID), CodeNotFound)
	e.setupActiveGrant(testGrantID)
	e.expect(op, fnActivateGrant, activateArgs(testGrantID), CodeInvalidState)
	e.must(op, fnCreateGrant, grantArgs("GRANT-TEST0002", testInstitution))
	e.expect(op, fnCreateGrant, grantArgs("GRANT-TEST0002", testInstitution), CodeAlreadyExists)
}

func TestNotFoundQueries(t *testing.T) {
	e := newEnv(t)
	a := auditorIdentity()
	e.expect(a, fnGetIssuer, testDID, CodeNotFound)
	e.expect(a, fnGetGrant, testGrantID, CodeNotFound)
	e.expect(a, fnGetDecision, "TXN-TEST0001", CodeNotFound)
}

// ---------------------------------------------------------------------------
// Queries over the index and key history
// ---------------------------------------------------------------------------

func TestListDecisionsByGrant(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	a := auditorIdentity()

	if out := e.must(a, fnListDecisions, testGrantID); out != "[]" {
		t.Fatalf("unknown grant: %s", out)
	}
	e.setupActiveGrant(testGrantID)
	if out := e.must(a, fnListDecisions, testGrantID); out != "[]" {
		t.Fatalf("no decisions: %s", out)
	}

	// GRANT-TEST00012 shares the "GRANT-TEST0001" prefix and must not leak in.
	e.setupActiveGrant("GRANT-TEST00012")
	for _, ref := range []string{"TXN-C", "TXN-A", "TXN-B"} {
		e.must(op, fnRecordDecision, decisionArgs(ref, testGrantID, DecisionRejected, 1))
	}
	e.must(op, fnRecordDecision, decisionArgs("TXN-0", "GRANT-TEST00012", DecisionRejected, 1))

	for _, reverse := range []bool{false, true} {
		e.stub.reverseRangeScan = reverse
		out := e.must(a, fnListDecisions, testGrantID)
		list := decode[[]Decision](t, out)
		var refs []string
		for _, d := range list {
			refs = append(refs, d.TxnRef)
			if d.GrantID != testGrantID {
				t.Fatalf("decision of another grant listed: %+v", d)
			}
		}
		if !reflect.DeepEqual(refs, []string{"TXN-A", "TXN-B", "TXN-C"}) {
			t.Fatalf("order = %v (reverse scan %t)", refs, reverse)
		}
	}
	if e.stub.openIterators != 0 {
		t.Fatalf("%d iterators left open", e.stub.openIterators)
	}
}

func TestGetGrantHistory(t *testing.T) {
	e := newEnv(t)
	a := auditorIdentity()
	if out := e.must(a, fnGetGrantHistory, testGrantID); out != "[]" {
		t.Fatalf("history of unknown grant: %s", out)
	}
	e.setupGrant(testGrantID)
	createTx := e.lastTxID
	e.now = testNow.Add(time.Minute)
	e.must(operatorIdentity(), fnActivateGrant, activateArgs(testGrantID))
	activateTx := e.lastTxID

	// Simulate a delete recorded in history (the contract never deletes).
	deleteTS := timestamppb.New(testNow.Add(2*time.Minute + 123456789))
	key := grantKey(testGrantID)
	e.stub.history[key] = append(e.stub.history[key], &queryresult.KeyModification{TxId: "tx-delete", Timestamp: deleteTS, IsDelete: true})

	raw := e.must(a, fnGetGrantHistory, testGrantID)
	var entries []json.RawMessage
	if err := json.Unmarshal([]byte(raw), &entries); err != nil {
		t.Fatal(err)
	}
	if len(entries) != 3 {
		t.Fatalf("history entries = %d", len(entries))
	}
	for _, entry := range entries {
		if keys := objectKeys(t, entry); !reflect.DeepEqual(keys, []string{"txId", "timestamp", "isDelete", "value"}) {
			t.Fatalf("history entry keys = %v", keys)
		}
	}
	// Fabric 2.x returns history newest first; the ledger order is preserved.
	del := decode[HistoryEntry](t, string(entries[0]))
	if del.TxID != "tx-delete" || !del.IsDelete || del.Value != nil || del.Timestamp != "2026-10-05T10:32:00.123Z" {
		t.Fatalf("delete entry = %+v", del)
	}
	act := decode[struct {
		TxID      string `json:"txId"`
		Timestamp string `json:"timestamp"`
		IsDelete  bool   `json:"isDelete"`
		Value     Grant  `json:"value"`
	}](t, string(entries[1]))
	if act.TxID != activateTx || act.IsDelete || act.Value.Status != GrantStatusActive || act.Timestamp != "2026-10-05T10:31:00.000Z" {
		t.Fatalf("activation entry = %+v", act)
	}
	if got := field(t, entries[2], "txId"); string(got) != `"`+createTx+`"` {
		t.Fatalf("creation entry txId = %s", got)
	}
	if status := field(t, field(t, entries[2], "value"), "status"); string(status) != `"PENDING_ELIGIBILITY"` {
		t.Fatalf("creation entry status = %s", status)
	}
	if e.stub.openIterators != 0 {
		t.Fatalf("%d iterators left open", e.stub.openIterators)
	}
}

// ---------------------------------------------------------------------------
// Wire format: events, JSON field names, timestamps, determinism
// ---------------------------------------------------------------------------

var (
	issuerKeys      = []string{"docType", "did", "name", "publicKeyJwk", "bbsPublicKeyMultibase", "status", "registeredBy", "registeredAt", "updatedAt"}
	jwkKeys         = []string{"kty", "crv", "x"}
	grantKeys       = []string{"docType", "grantId", "programRef", "institutionId", "beneficiaryRef", "amountPaise", "currency", "validFrom", "validUntil", "status", "consentVersion", "consentPolicyHash", "eligibility", "studentConsent", "utilisedPaise", "createdBy", "createdAt", "updatedAt"}
	eligibilityKeys = []string{"presentationHash", "issuerDid", "verifiedAt"}
	consentKeys     = []string{"termsHash", "acceptedAt"}
	decisionKeys    = []string{"docType", "txnRef", "grantId", "amountPaise", "category", "merchantId", "decision", "riskScore", "reasonCodes", "decisionHash", "decidedAt", "review", "utilisation"}
	reviewKeys      = []string{"outcome", "reviewerRef", "noteHash", "reviewedAt"}
	utilisationKeys = []string{"paymentRefHash", "amountPaise", "balanceAfterPaise", "recordedAt"}
	eventKeys       = []string{"eventType", "txId", "timestamp", "data"}
)

func requireKeys(t *testing.T, raw []byte, want []string) {
	t.Helper()
	if got := objectKeys(t, raw); !reflect.DeepEqual(got, want) {
		t.Fatalf("keys = %v\nwant %v\nin %s", got, want, raw)
	}
}

func TestJSONFieldNames(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()

	issuer := []byte(e.must(op, fnRegisterIssuer, issuerArgs()))
	requireKeys(t, issuer, issuerKeys)
	requireKeys(t, field(t, issuer, "publicKeyJwk"), jwkKeys)
	e.issuerDone = true

	pending := []byte(e.must(op, fnCreateGrant, grantArgs(testGrantID, testInstitution)))
	requireKeys(t, pending, grantKeys)
	for _, k := range []string{"eligibility", "studentConsent"} {
		if v := field(t, pending, k); string(v) != "null" {
			t.Fatalf("%s = %s, want null", k, v)
		}
	}
	active := []byte(e.must(op, fnActivateGrant, activateArgs(testGrantID)))
	requireKeys(t, active, grantKeys)
	requireKeys(t, field(t, active, "eligibility"), eligibilityKeys)
	requireKeys(t, field(t, active, "studentConsent"), consentKeys)

	decision := []byte(e.must(op, fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 1)))
	requireKeys(t, decision, decisionKeys)
	for _, k := range []string{"review", "utilisation"} {
		if v := field(t, decision, k); string(v) != "null" {
			t.Fatalf("%s = %s, want null", k, v)
		}
	}
	reviewed := []byte(e.must(op, fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved)))
	requireKeys(t, field(t, reviewed, "review"), reviewKeys)

	result := []byte(e.must(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001")))
	requireKeys(t, result, []string{"decision", "grant"})
	requireKeys(t, field(t, result, "decision"), decisionKeys)
	requireKeys(t, field(t, result, "grant"), grantKeys)
	requireKeys(t, field(t, field(t, result, "decision"), "utilisation"), utilisationKeys)

	// Stored documents are byte-identical to what the functions return.
	if got := e.stub.state[decisionKey("TXN-TEST0001")]; !bytes.Equal(got, field(t, result, "decision")) {
		t.Fatalf("stored decision differs from returned decision:\n%s\n%s", got, field(t, result, "decision"))
	}
}

func TestEvents(t *testing.T) {
	e := newEnv(t)
	op := operatorIdentity()
	e.now = time.Date(2026, 10, 5, 10, 30, 0, 987654321, time.UTC)
	steps := []struct {
		fn    txFunc
		input obj
		event string
	}{
		{fnRegisterIssuer, issuerArgs(), EventIssuerRegistered},
		{fnCreateGrant, grantArgs(testGrantID, testInstitution), EventGrantCreated},
		{fnUpdateConsentPolicy, consentArgs(testGrantID, 2), EventConsentPolicyUpdated},
		{fnActivateGrant, activateArgs(testGrantID), EventGrantActivated},
		{fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 1), EventTransactionDecided},
		{fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved), EventTransactionReviewed},
		{fnRecordUtilisation, utilisationArgs("TXN-TEST0001"), EventUtilisationRecorded},
		{fnUpdateGrantStatus, statusArgs(testGrantID, GrantStatusSuspended), EventGrantStatusChanged},
		{fnRevokeIssuer, obj{"did": testDID, "reason": "Synthetic revocation"}, EventIssuerRevoked},
	}
	for _, s := range steps {
		out := e.must(op, s.fn, s.input)
		if len(e.lastEvents) != 1 {
			t.Fatalf("%s: %d events", s.event, len(e.lastEvents))
		}
		ev := e.lastEvents[0]
		if ev.name != s.event {
			t.Fatalf("event name = %q, want %q", ev.name, s.event)
		}
		requireKeys(t, ev.payload, eventKeys)
		var payload struct {
			EventType string          `json:"eventType"`
			TxID      string          `json:"txId"`
			Timestamp string          `json:"timestamp"`
			Data      json.RawMessage `json:"data"`
		}
		if err := json.Unmarshal(ev.payload, &payload); err != nil {
			t.Fatal(err)
		}
		if payload.EventType != s.event || payload.TxID != e.lastTxID || payload.Timestamp != "2026-10-05T10:30:00.987Z" {
			t.Fatalf("payload header = %+v", payload)
		}
		if !bytes.Equal(payload.Data, []byte(out)) {
			t.Fatalf("event data differs from result:\n%s\n%s", payload.Data, out)
		}
		if s.event == EventUtilisationRecorded {
			requireKeys(t, payload.Data, []string{"decision", "grant"})
		}
	}
	// Failed transactions emit no committed event.
	if _, err := e.invoke(op, fnRecordUtilisation, utilisationArgs("TXN-TEST0001")); err == nil {
		t.Fatal("expected failure")
	}
}

func TestLedgerTimeFormatting(t *testing.T) {
	cases := []struct {
		ledger time.Time
		want   string
	}{
		{time.Date(2026, 10, 5, 10, 30, 0, 0, time.UTC), "2026-10-05T10:30:00.000Z"},
		{time.Date(2026, 10, 5, 10, 30, 0, 999_999_999, time.UTC), "2026-10-05T10:30:00.999Z"},
		{time.Date(2026, 10, 5, 16, 0, 0, 1_000_000, time.FixedZone("IST", 19800)), "2026-10-05T10:30:00.001Z"},
	}
	for _, c := range cases {
		e := newEnv(t)
		e.now = c.ledger
		g := decode[Grant](t, e.must(operatorIdentity(), fnCreateGrant, grantArgs(testGrantID, testInstitution)))
		if g.CreatedAt != c.want || g.UpdatedAt != c.want {
			t.Fatalf("createdAt = %s, want %s", g.CreatedAt, c.want)
		}
	}
	for _, s := range []string{"2026-10-05T10:30:00.000Z", "2000-02-29T23:59:59.999Z"} {
		if _, err := parseTimestamp(s); err != nil {
			t.Fatalf("parseTimestamp(%q): %v", s, err)
		}
	}
	for _, s := range []string{"2026-10-05T10:30:00.000z", "2026-10-05T24:00:00.000Z", "2026-10-05 10:30:00.000Z", "2026-10-05T10:30:00.0000Z", "2001-02-29T00:00:00.000Z"} {
		if _, err := parseTimestamp(s); err == nil {
			t.Fatalf("parseTimestamp(%q) accepted", s)
		}
	}
}

func TestNoHTMLEscaping(t *testing.T) {
	e := newEnv(t)
	name := "Test Institute <Research> & Training"
	out := e.must(operatorIdentity(), fnRegisterIssuer, with(issuerArgs(), "name", name))
	if !strings.Contains(out, `"name":"`+name+`"`) {
		t.Fatalf("name was escaped differently from JSON.stringify: %s", out)
	}
	if stored := string(e.stub.state[issuerKey(testDID)]); stored != out {
		t.Fatalf("stored issuer differs from response:\n%s\n%s", stored, out)
	}
}

func runScenario(t *testing.T) (*env, []string) {
	e := newEnv(t)
	op := operatorIdentity()
	var outputs []string
	steps := []struct {
		fn    txFunc
		input any
	}{
		{fnRegisterIssuer, issuerArgs()},
		{fnCreateGrant, grantArgs(testGrantID, testInstitution)},
		{fnActivateGrant, activateArgs(testGrantID)},
		{fnRecordDecision, decisionArgs("TXN-TEST0002", testGrantID, DecisionApproved, 250_000)},
		{fnRecordDecision, decisionArgs("TXN-TEST0001", testGrantID, DecisionFlagged, 100_000)},
		{fnRecordReview, reviewArgs("TXN-TEST0001", ReviewApproved)},
		{fnRecordUtilisation, utilisationArgs("TXN-TEST0001")},
		{fnRecordUtilisation, utilisationArgs("TXN-TEST0002")},
		{fnListDecisions, testGrantID},
		{fnGetGrantHistory, testGrantID},
	}
	for i, s := range steps {
		e.now = testNow.Add(time.Duration(i) * time.Second)
		out := e.must(op, s.fn, s.input)
		for _, ev := range e.lastEvents {
			out += "|" + ev.name + "|" + string(ev.payload)
		}
		outputs = append(outputs, out)
	}
	return e, outputs
}

func TestDeterminism(t *testing.T) {
	e1, out1 := runScenario(t)
	e2, out2 := runScenario(t)
	if !reflect.DeepEqual(out1, out2) {
		t.Fatal("outputs differ between identical runs")
	}
	if !reflect.DeepEqual(e1.stub.state, e2.stub.state) {
		t.Fatal("world state differs between identical runs")
	}
}

func TestLedgerErrorsAreReported(t *testing.T) {
	e := newEnv(t)
	e.setupGrant(testGrantID)
	e.stub.getStateErr = errors.New("state database unavailable")
	e.expect(auditorIdentity(), fnGetGrant, testGrantID, CodeInvalidState)
	e.expect(operatorIdentity(), fnActivateGrant, activateArgs(testGrantID), CodeInvalidState)
}

// ---------------------------------------------------------------------------
// contractapi integration
// ---------------------------------------------------------------------------

func TestChaincodeInvokeEndToEnd(t *testing.T) {
	cc, err := contractapi.NewChaincode(NewContract())
	if err != nil {
		t.Fatalf("NewChaincode: %v", err)
	}
	stub := newFakeStub()
	seq := 0
	invoke := func(attrs map[string]string, fn string, args ...string) (int32, string, string) {
		seq++
		stub.beginTx(fmt.Sprintf("%064x", seq), testNow)
		stub.creator = newCreator(t, attrs)
		stub.fn, stub.args = fn, args
		resp := cc.Invoke(stub)
		if resp.GetStatus() == shim.OK {
			stub.commit()
		} else {
			stub.rollback()
		}
		return resp.GetStatus(), string(resp.GetPayload()), resp.GetMessage()
	}
	operator := map[string]string{AttrRole: "operator"}

	status, payload, msg := invoke(operator, "RegisterIssuer", toArg(t, issuerArgs()))
	if status != shim.OK {
		t.Fatalf("RegisterIssuer failed: %s", msg)
	}
	if !strings.HasPrefix(payload, `{"docType":"issuer","did":"`+testDID+`"`) {
		t.Fatalf("payload is not the raw issuer JSON: %s", payload)
	}

	status, _, msg = invoke(map[string]string{AttrRole: "auditor"}, "CreateGrant", toArg(t, grantArgs(testGrantID, testInstitution)))
	if status != shim.ERROR || !strings.HasPrefix(msg, "ACCESS_DENIED: ") {
		t.Fatalf("auditor write: status %d, message %q", status, msg)
	}
	status, _, msg = invoke(operator, "CreateGrant", `{"grantId":"x"}`)
	if status != shim.ERROR || !strings.HasPrefix(msg, "INVALID_ARGUMENT: ") {
		t.Fatalf("invalid input: status %d, message %q", status, msg)
	}
	status, _, msg = invoke(operator, "DeleteEverything", "{}")
	if status != shim.ERROR || !strings.HasPrefix(msg, "INVALID_ARGUMENT: unknown function") {
		t.Fatalf("unknown function: status %d, message %q", status, msg)
	}
	status, _, msg = invoke(map[string]string{}, "GetIssuer", testDID)
	if status != shim.ERROR || !strings.HasPrefix(msg, "ACCESS_DENIED: ") {
		t.Fatalf("no role: status %d, message %q", status, msg)
	}

	status, payload, msg = invoke(map[string]string{AttrRole: "institution", AttrInstitutionID: testInstitution}, "CreateGrant", toArg(t, grantArgs(testGrantID, testInstitution)))
	if status != shim.OK || !strings.Contains(payload, `"createdBy":"institution"`) {
		t.Fatalf("institution CreateGrant: status %d, message %q, payload %s", status, msg, payload)
	}
	status, payload, _ = invoke(map[string]string{AttrRole: "auditor"}, "ListDecisionsByGrant", testGrantID)
	if status != shim.OK || payload != "[]" {
		t.Fatalf("ListDecisionsByGrant: status %d, payload %q", status, payload)
	}

	// Contract metadata marks queries as EVALUATE and writes as SUBMIT.
	status, payload, msg = invoke(map[string]string{}, "org.hyperledger.fabric:GetMetadata")
	if status != shim.OK {
		t.Fatalf("GetMetadata: %s", msg)
	}
	var md struct {
		Contracts map[string]struct {
			Transactions []struct {
				Name string   `json:"name"`
				Tag  []string `json:"tag"`
			} `json:"transactions"`
		} `json:"contracts"`
	}
	if err := json.Unmarshal([]byte(payload), &md); err != nil {
		t.Fatal(err)
	}
	contract, ok := md.Contracts["TruSpendContract"]
	if !ok {
		t.Fatalf("contract missing from metadata: %s", payload)
	}
	evaluate := map[string]bool{"GetIssuer": true, "GetGrant": true, "GetDecision": true, "ListDecisionsByGrant": true, "GetGrantHistory": true}
	seen := map[string]bool{}
	for _, tx := range contract.Transactions {
		seen[tx.Name] = true
		wantTag := "SUBMIT"
		if evaluate[tx.Name] {
			wantTag = "EVALUATE"
		}
		if !contains(tx.Tag, wantTag) {
			t.Fatalf("%s tags = %v, want %s", tx.Name, tx.Tag, wantTag)
		}
	}
	for _, name := range []string{"RegisterIssuer", "RevokeIssuer", "CreateGrant", "UpdateConsentPolicy", "ActivateGrant", "RecordDecision", "RecordReview", "RecordUtilisation", "UpdateGrantStatus", "GetIssuer", "GetGrant", "GetDecision", "ListDecisionsByGrant", "GetGrantHistory"} {
		if !seen[name] {
			t.Fatalf("transaction %s missing from metadata", name)
		}
	}
	if len(seen) != 14 {
		t.Fatalf("unexpected transactions exported: %v", seen)
	}
}

func contains(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}
