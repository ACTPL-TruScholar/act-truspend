// Package contract implements the TruSpend chaincode for DRUNIX, following
// the DRUNIX ledger contract in docs/drunix-ledger.md.
//
// Write functions take a single JSON string argument and return the updated
// document as JSON; query functions take plain string arguments. Every write
// function emits exactly one chaincode event. Errors are rendered as
// "<CODE>: <message>".
package contract

import (
	"bytes"
	"encoding/json"
	"slices"
	"strings"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
	"github.com/hyperledger/fabric-contract-api-go/v2/metadata"
)

// TruSpendContract is the TruSpend smart contract.
type TruSpendContract struct {
	contractapi.Contract
}

// NewContract returns a TruSpendContract with metadata and an unknown-function
// handler that reports errors in the contract's error format.
func NewContract() *TruSpendContract {
	c := &TruSpendContract{}
	c.Info = metadata.InfoMetadata{
		Title:       "TruSpend",
		Description: "Purpose-bound grants, consent and utilisation records for DRUNIX",
		Version:     "1.0.0",
	}
	c.UnknownTransaction = unknownTransaction
	return c
}

// GetEvaluateTransactions marks the query functions as evaluate-only in the
// contract metadata.
func (c *TruSpendContract) GetEvaluateTransactions() []string {
	return []string{"GetIssuer", "GetGrant", "GetDecision", "ListDecisionsByGrant", "GetGrantHistory"}
}

func unknownTransaction(ctx contractapi.TransactionContextInterface) error {
	fn, _ := ctx.GetStub().GetFunctionAndParameters()
	return newError(CodeInvalidArgument, "unknown function %q", fn)
}

// Write-function inputs. Pointer fields distinguish missing or null values
// from zero values; every field is required.

type jwkInput struct {
	Kty *string `json:"kty"`
	Crv *string `json:"crv"`
	X   *string `json:"x"`
}

type registerIssuerInput struct {
	DID          *string   `json:"did"`
	Name         *string   `json:"name"`
	PublicKeyJWK *jwkInput `json:"publicKeyJwk"`
	// BBSPublicKeyMultibase is required but nullable, like riskScore.
	BBSPublicKeyMultibase json.RawMessage `json:"bbsPublicKeyMultibase"`
}

type revokeIssuerInput struct {
	DID    *string `json:"did"`
	Reason *string `json:"reason"`
}

type createGrantInput struct {
	GrantID           *string `json:"grantId"`
	ProgramRef        *string `json:"programRef"`
	InstitutionID     *string `json:"institutionId"`
	BeneficiaryRef    *string `json:"beneficiaryRef"`
	AmountPaise       *int64  `json:"amountPaise"`
	Currency          *string `json:"currency"`
	ValidFrom         *string `json:"validFrom"`
	ValidUntil        *string `json:"validUntil"`
	ConsentPolicyHash *string `json:"consentPolicyHash"`
}

type updateConsentPolicyInput struct {
	GrantID           *string `json:"grantId"`
	ConsentVersion    *int64  `json:"consentVersion"`
	ConsentPolicyHash *string `json:"consentPolicyHash"`
}

type activateGrantInput struct {
	GrantID          *string `json:"grantId"`
	PresentationHash *string `json:"presentationHash"`
	IssuerDID        *string `json:"issuerDid"`
	TermsHash        *string `json:"termsHash"`
}

type recordDecisionInput struct {
	TxnRef       *string         `json:"txnRef"`
	GrantID      *string         `json:"grantId"`
	AmountPaise  *int64          `json:"amountPaise"`
	Category     *string         `json:"category"`
	MerchantID   *string         `json:"merchantId"`
	Decision     *string         `json:"decision"`
	RiskScore    json.RawMessage `json:"riskScore"`
	ReasonCodes  []string        `json:"reasonCodes"`
	DecisionHash *string         `json:"decisionHash"`
}

type recordReviewInput struct {
	TxnRef      *string `json:"txnRef"`
	Outcome     *string `json:"outcome"`
	ReviewerRef *string `json:"reviewerRef"`
	NoteHash    *string `json:"noteHash"`
}

type recordUtilisationInput struct {
	TxnRef         *string `json:"txnRef"`
	PaymentRefHash *string `json:"paymentRefHash"`
}

type updateGrantStatusInput struct {
	GrantID *string `json:"grantId"`
	Status  *string `json:"status"`
	Reason  *string `json:"reason"`
}

// allowedTransitions is the UpdateGrantStatus transition table.
var allowedTransitions = map[string][]string{
	GrantStatusActive:             {GrantStatusSuspended, GrantStatusClosed, GrantStatusExpired},
	GrantStatusSuspended:          {GrantStatusActive, GrantStatusClosed, GrantStatusExpired},
	GrantStatusPendingEligibility: {GrantStatusClosed, GrantStatusExpired},
}

// ---------------------------------------------------------------------------
// Write functions
// ---------------------------------------------------------------------------

// RegisterIssuer registers (or re-registers a revoked) trusted credential
// issuer. Roles: operator. Event: IssuerRegistered.
func (c *TruSpendContract) RegisterIssuer(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator)
	if err != nil {
		return "", err
	}
	var in registerIssuerInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	did := v.did("did", in.DID)
	name := v.text("name", in.Name, maxTextLength)
	jwk := v.jwk("publicKeyJwk", in.PublicKeyJWK)
	bbsKey := v.bbsPublicKey("bbsPublicKeyMultibase", in.BBSPublicKeyMultibase)
	if v.err != nil {
		return "", v.err
	}

	existing, err := tx.getIssuer(did)
	if err != nil {
		return "", err
	}
	if existing != nil && existing.Status == IssuerStatusActive {
		return "", newError(CodeAlreadyExists, "issuer %q is already registered", did)
	}

	issuer := &Issuer{
		DocType:      DocTypeIssuer,
		DID:          did,
		Name:         name,
		PublicKeyJWK: jwk,
		BBSPublicKey: bbsKey,
		Status:       IssuerStatusActive,
		RegisteredBy: string(tx.caller.Role),
		RegisteredAt: tx.now,
		UpdatedAt:    tx.now,
	}
	return tx.commit(issuerKey(did), issuer, EventIssuerRegistered)
}

// RevokeIssuer revokes an active issuer. Roles: operator. Event:
// IssuerRevoked.
func (c *TruSpendContract) RevokeIssuer(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator)
	if err != nil {
		return "", err
	}
	var in revokeIssuerInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	did := v.did("did", in.DID)
	v.text("reason", in.Reason, maxTextLength)
	if v.err != nil {
		return "", v.err
	}

	issuer, err := tx.getIssuer(did)
	if err != nil {
		return "", err
	}
	if issuer == nil {
		return "", newError(CodeNotFound, "issuer %q not found", did)
	}
	if issuer.Status != IssuerStatusActive {
		return "", newError(CodeInvalidState, "issuer %q is %s, not ACTIVE", did, issuer.Status)
	}

	issuer.Status = IssuerStatusRevoked
	issuer.UpdatedAt = tx.now
	return tx.commit(issuerKey(did), issuer, EventIssuerRevoked)
}

// CreateGrant creates a grant in PENDING_ELIGIBILITY. Roles: operator,
// institution (own). Event: GrantCreated.
func (c *TruSpendContract) CreateGrant(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator, RoleInstitution)
	if err != nil {
		return "", err
	}
	var in createGrantInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	grantID := v.id("grantId", in.GrantID)
	programRef := v.id("programRef", in.ProgramRef)
	institutionID := v.id("institutionId", in.InstitutionID)
	beneficiaryRef := v.hash("beneficiaryRef", in.BeneficiaryRef)
	amount := v.amount("amountPaise", in.AmountPaise)
	currency := v.oneOf("currency", in.Currency, CurrencyINR)
	validFrom, from := v.timestamp("validFrom", in.ValidFrom)
	validUntil, until := v.timestamp("validUntil", in.ValidUntil)
	consentPolicyHash := v.hash("consentPolicyHash", in.ConsentPolicyHash)
	if v.err != nil {
		return "", v.err
	}
	if !until.After(from) {
		return "", newError(CodeInvalidArgument, "validUntil must be after validFrom")
	}
	if err := tx.caller.checkInstitution(institutionID); err != nil {
		return "", err
	}

	existing, err := tx.getGrant(grantID)
	if err != nil {
		return "", err
	}
	if existing != nil {
		return "", newError(CodeAlreadyExists, "grant %q already exists", grantID)
	}

	grant := &Grant{
		DocType:           DocTypeGrant,
		GrantID:           grantID,
		ProgramRef:        programRef,
		InstitutionID:     institutionID,
		BeneficiaryRef:    beneficiaryRef,
		AmountPaise:       amount,
		Currency:          currency,
		ValidFrom:         validFrom,
		ValidUntil:        validUntil,
		Status:            GrantStatusPendingEligibility,
		ConsentVersion:    1,
		ConsentPolicyHash: consentPolicyHash,
		Eligibility:       nil,
		StudentConsent:    nil,
		UtilisedPaise:     0,
		CreatedBy:         string(tx.caller.Role),
		CreatedAt:         tx.now,
		UpdatedAt:         tx.now,
	}
	return tx.commit(grantKey(grantID), grant, EventGrantCreated)
}

// UpdateConsentPolicy moves a grant to the next consent policy version.
// Roles: operator, institution (own). Event: ConsentPolicyUpdated.
func (c *TruSpendContract) UpdateConsentPolicy(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator, RoleInstitution)
	if err != nil {
		return "", err
	}
	var in updateConsentPolicyInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	grantID := v.id("grantId", in.GrantID)
	version := v.positiveVersion("consentVersion", in.ConsentVersion)
	policyHash := v.hash("consentPolicyHash", in.ConsentPolicyHash)
	if v.err != nil {
		return "", v.err
	}

	grant, err := tx.requireGrant(grantID)
	if err != nil {
		return "", err
	}
	if err := tx.caller.checkInstitution(grant.InstitutionID); err != nil {
		return "", err
	}
	if version != grant.ConsentVersion+1 {
		return "", newError(CodeInvalidState, "consentVersion must be %d", grant.ConsentVersion+1)
	}
	if grant.Status == GrantStatusClosed || grant.Status == GrantStatusExpired {
		return "", newError(CodeInvalidState, "grant %q is %s", grantID, grant.Status)
	}

	grant.ConsentVersion = version
	grant.ConsentPolicyHash = policyHash
	grant.UpdatedAt = tx.now
	return tx.commit(grantKey(grantID), grant, EventConsentPolicyUpdated)
}

// ActivateGrant records verified eligibility and student consent and makes
// the grant ACTIVE. Roles: operator. Event: GrantActivated.
func (c *TruSpendContract) ActivateGrant(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator)
	if err != nil {
		return "", err
	}
	var in activateGrantInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	grantID := v.id("grantId", in.GrantID)
	presentationHash := v.hash("presentationHash", in.PresentationHash)
	issuerDID := v.did("issuerDid", in.IssuerDID)
	termsHash := v.hash("termsHash", in.TermsHash)
	if v.err != nil {
		return "", v.err
	}

	grant, err := tx.requireGrant(grantID)
	if err != nil {
		return "", err
	}
	if grant.Status != GrantStatusPendingEligibility {
		return "", newError(CodeInvalidState, "grant %q is %s, not PENDING_ELIGIBILITY", grantID, grant.Status)
	}
	issuer, err := tx.getIssuer(issuerDID)
	if err != nil {
		return "", err
	}
	if issuer == nil || issuer.Status != IssuerStatusActive {
		return "", newError(CodeIssuerNotTrusted, "issuer %q is not a trusted active issuer", issuerDID)
	}
	if err := tx.requireBeforeValidUntil(grant); err != nil {
		return "", err
	}

	grant.Eligibility = &Eligibility{PresentationHash: presentationHash, IssuerDID: issuerDID, VerifiedAt: tx.now}
	grant.StudentConsent = &StudentConsent{TermsHash: termsHash, AcceptedAt: tx.now}
	grant.Status = GrantStatusActive
	grant.UpdatedAt = tx.now
	return tx.commit(grantKey(grantID), grant, EventGrantActivated)
}

// RecordDecision records an AI-Powered Risk Intelligence decision for a transaction. APPROVED
// decisions require an active, valid grant with sufficient balance; other
// decisions are always recorded so that rejected attempts remain auditable.
// Roles: operator. Event: TransactionDecided.
func (c *TruSpendContract) RecordDecision(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator)
	if err != nil {
		return "", err
	}
	var in recordDecisionInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	txnRef := v.id("txnRef", in.TxnRef)
	grantID := v.id("grantId", in.GrantID)
	amount := v.amount("amountPaise", in.AmountPaise)
	category := v.pattern("category", in.Category, categoryPattern, "^[A-Z_]{2,40}$")
	merchantID := v.id("merchantId", in.MerchantID)
	decision := v.oneOf("decision", in.Decision, DecisionApproved, DecisionFlagged, DecisionApprovalRequired, DecisionRejected)
	riskScore := v.riskScore("riskScore", in.RiskScore)
	reasonCodes := v.reasonCodes("reasonCodes", in.ReasonCodes)
	decisionHash := v.hash("decisionHash", in.DecisionHash)
	if v.err != nil {
		return "", v.err
	}

	grant, err := tx.requireGrant(grantID)
	if err != nil {
		return "", err
	}
	existing, err := tx.getDecision(txnRef)
	if err != nil {
		return "", err
	}
	if existing != nil {
		return "", newError(CodeAlreadyExists, "decision for txnRef %q already exists", txnRef)
	}
	if decision == DecisionApproved {
		if err := tx.requireSpendable(grant, amount); err != nil {
			return "", err
		}
	}

	d := &Decision{
		DocType:      DocTypeDecision,
		TxnRef:       txnRef,
		GrantID:      grantID,
		AmountPaise:  amount,
		Category:     category,
		MerchantID:   merchantID,
		Decision:     decision,
		RiskScore:    riskScore,
		ReasonCodes:  reasonCodes,
		DecisionHash: decisionHash,
		DecidedAt:    tx.now,
		Review:       nil,
		Utilisation:  nil,
	}
	indexKey, err := tx.stub.CreateCompositeKey(DecisionByGrantIndex, []string{grantID, txnRef})
	if err != nil {
		return "", ledgerError("creating the decision index key", err)
	}
	// Index entries carry no data, but DRUNIX's SQL state database stores values as UTF-8 text,
	// so the usual single NUL byte would fail the block on the committing peer.
	if err := tx.stub.PutState(indexKey, []byte("{}")); err != nil {
		return "", ledgerError("writing the decision index", err)
	}
	return tx.commit(decisionKey(txnRef), d, EventTransactionDecided)
}

// RecordReview records the manual review of a FLAGGED or APPROVAL_REQUIRED
// decision. Roles: operator, institution (own grant). Event:
// TransactionReviewed.
func (c *TruSpendContract) RecordReview(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator, RoleInstitution)
	if err != nil {
		return "", err
	}
	var in recordReviewInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	txnRef := v.id("txnRef", in.TxnRef)
	outcome := v.oneOf("outcome", in.Outcome, ReviewApproved, ReviewRejected)
	reviewerRef := v.pattern("reviewerRef", in.ReviewerRef, reviewerRefPattern, "^[A-Za-z0-9:_-]{1,128}$")
	noteHash := v.hash("noteHash", in.NoteHash)
	if v.err != nil {
		return "", v.err
	}

	d, err := tx.requireDecision(txnRef)
	if err != nil {
		return "", err
	}
	grant, err := tx.requireGrantOfDecision(d)
	if err != nil {
		return "", err
	}
	if err := tx.caller.checkInstitution(grant.InstitutionID); err != nil {
		return "", err
	}
	if d.Decision != DecisionFlagged && d.Decision != DecisionApprovalRequired {
		return "", newError(CodeInvalidState, "decision %q is %s and cannot be reviewed", txnRef, d.Decision)
	}
	if d.Review != nil {
		return "", newError(CodeInvalidState, "decision %q has already been reviewed", txnRef)
	}
	if outcome == ReviewApproved {
		if err := tx.requireSpendable(grant, d.AmountPaise); err != nil {
			return "", err
		}
	}

	d.Review = &Review{Outcome: outcome, ReviewerRef: reviewerRef, NoteHash: noteHash, ReviewedAt: tx.now}
	return tx.commit(decisionKey(txnRef), d, EventTransactionReviewed)
}

// RecordUtilisation records the payment for an effectively approved decision
// and debits the grant balance. Returns {"decision", "grant"}. Roles:
// operator. Event: UtilisationRecorded.
func (c *TruSpendContract) RecordUtilisation(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator)
	if err != nil {
		return "", err
	}
	var in recordUtilisationInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	txnRef := v.id("txnRef", in.TxnRef)
	paymentRefHash := v.hash("paymentRefHash", in.PaymentRefHash)
	if v.err != nil {
		return "", v.err
	}

	d, err := tx.requireDecision(txnRef)
	if err != nil {
		return "", err
	}
	if !d.effectivelyApproved() {
		return "", newError(CodeInvalidState, "decision %q is not approved", txnRef)
	}
	if d.Utilisation != nil {
		return "", newError(CodeAlreadyExists, "utilisation for txnRef %q is already recorded", txnRef)
	}
	grant, err := tx.requireGrantOfDecision(d)
	if err != nil {
		return "", err
	}
	if grant.Status != GrantStatusActive {
		return "", newError(CodeInvalidState, "grant %q is %s, not ACTIVE", grant.GrantID, grant.Status)
	}
	if err := tx.requireBeforeValidUntil(grant); err != nil {
		return "", err
	}
	if d.AmountPaise > grant.availablePaise() {
		return "", insufficientBalance(grant, d.AmountPaise)
	}

	grant.UtilisedPaise += d.AmountPaise
	grant.UpdatedAt = tx.now
	d.Utilisation = &Utilisation{
		PaymentRefHash:    paymentRefHash,
		AmountPaise:       d.AmountPaise,
		BalanceAfterPaise: grant.availablePaise(),
		RecordedAt:        tx.now,
	}
	if err := tx.put(grantKey(grant.GrantID), grant); err != nil {
		return "", err
	}
	if err := tx.put(decisionKey(txnRef), d); err != nil {
		return "", err
	}
	result := &UtilisationResult{Decision: d, Grant: grant}
	if err := tx.emit(EventUtilisationRecorded, result); err != nil {
		return "", err
	}
	return respond(result)
}

// UpdateGrantStatus changes a grant's status according to the transition
// table. Roles: operator, institution (own). Event: GrantStatusChanged.
func (c *TruSpendContract) UpdateGrantStatus(ctx contractapi.TransactionContextInterface, input string) (string, error) {
	tx, err := beginWrite(ctx, RoleOperator, RoleInstitution)
	if err != nil {
		return "", err
	}
	var in updateGrantStatusInput
	if err := decodeInput(input, &in); err != nil {
		return "", err
	}
	v := &validator{}
	grantID := v.id("grantId", in.GrantID)
	status := v.oneOf("status", in.Status, GrantStatusPendingEligibility, GrantStatusActive,
		GrantStatusSuspended, GrantStatusClosed, GrantStatusExpired)
	v.text("reason", in.Reason, maxTextLength)
	if v.err != nil {
		return "", v.err
	}

	grant, err := tx.requireGrant(grantID)
	if err != nil {
		return "", err
	}
	if err := tx.caller.checkInstitution(grant.InstitutionID); err != nil {
		return "", err
	}
	if !slices.Contains(allowedTransitions[grant.Status], status) {
		return "", newError(CodeInvalidState, "grant %q cannot move from %s to %s", grantID, grant.Status, status)
	}
	until, err := parseStoredTime(grant.ValidUntil)
	if err != nil {
		return "", err
	}
	if status == GrantStatusExpired && tx.time.Before(until) {
		return "", newError(CodeInvalidState, "grant %q cannot be marked EXPIRED before validUntil", grantID)
	}
	if grant.Status == GrantStatusSuspended && status == GrantStatusActive && !tx.time.Before(until) {
		return "", newError(CodeGrantExpired, "grant %q expired at %s", grantID, grant.ValidUntil)
	}

	grant.Status = status
	grant.UpdatedAt = tx.now
	return tx.commit(grantKey(grantID), grant, EventGrantStatusChanged)
}

// ---------------------------------------------------------------------------
// Query functions
// ---------------------------------------------------------------------------

// GetIssuer returns the issuer registered under did.
func (c *TruSpendContract) GetIssuer(ctx contractapi.TransactionContextInterface, did string) (string, error) {
	tx, err := beginQuery(ctx)
	if err != nil {
		return "", err
	}
	if err := validateDID(did); err != nil {
		return "", newError(CodeInvalidArgument, "did %s", err.Error())
	}
	issuer, err := tx.getIssuer(did)
	if err != nil {
		return "", err
	}
	if issuer == nil {
		return "", newError(CodeNotFound, "issuer %q not found", did)
	}
	return respond(issuer)
}

// GetGrant returns the grant with the given ID.
func (c *TruSpendContract) GetGrant(ctx contractapi.TransactionContextInterface, grantID string) (string, error) {
	tx, err := beginQuery(ctx)
	if err != nil {
		return "", err
	}
	if err := validateQueryID("grantId", grantID); err != nil {
		return "", err
	}
	grant, err := tx.requireGrant(grantID)
	if err != nil {
		return "", err
	}
	return respond(grant)
}

// GetDecision returns the decision recorded for txnRef.
func (c *TruSpendContract) GetDecision(ctx contractapi.TransactionContextInterface, txnRef string) (string, error) {
	tx, err := beginQuery(ctx)
	if err != nil {
		return "", err
	}
	if err := validateQueryID("txnRef", txnRef); err != nil {
		return "", err
	}
	d, err := tx.requireDecision(txnRef)
	if err != nil {
		return "", err
	}
	return respond(d)
}

// ListDecisionsByGrant returns all decisions of a grant sorted by txnRef, or
// an empty array if there are none.
func (c *TruSpendContract) ListDecisionsByGrant(ctx contractapi.TransactionContextInterface, grantID string) (string, error) {
	tx, err := beginQuery(ctx)
	if err != nil {
		return "", err
	}
	if err := validateQueryID("grantId", grantID); err != nil {
		return "", err
	}
	decisions, err := tx.listDecisions(grantID)
	if err != nil {
		return "", err
	}
	return respond(decisions)
}

// GetGrantHistory returns the modification history of a grant key as
// [{txId, timestamp, isDelete, value}], in the order provided by the ledger.
func (c *TruSpendContract) GetGrantHistory(ctx contractapi.TransactionContextInterface, grantID string) (string, error) {
	tx, err := beginQuery(ctx)
	if err != nil {
		return "", err
	}
	if err := validateQueryID("grantId", grantID); err != nil {
		return "", err
	}
	entries, err := tx.grantHistory(grantID)
	if err != nil {
		return "", err
	}
	return respond(entries)
}

// ---------------------------------------------------------------------------
// Transaction helpers
// ---------------------------------------------------------------------------

// txn bundles the per-transaction stub, caller and ledger time.
type txn struct {
	stub   shim.ChaincodeStubInterface
	caller *Caller
	txID   string
	time   time.Time // ledger time truncated to milliseconds
	now    string    // time formatted as RFC 3339 UTC with milliseconds
}

// beginWrite authorises the caller and captures the ledger time.
func beginWrite(ctx contractapi.TransactionContextInterface, roles ...Role) (*txn, error) {
	caller, err := authorise(ctx, roles...)
	if err != nil {
		return nil, err
	}
	stub := ctx.GetStub()
	ts, err := stub.GetTxTimestamp()
	if err != nil {
		return nil, ledgerError("reading the transaction timestamp", err)
	}
	if err := ts.CheckValid(); err != nil {
		return nil, ledgerError("reading the transaction timestamp", err)
	}
	t := ts.AsTime().UTC().Truncate(time.Millisecond)
	return &txn{stub: stub, caller: caller, txID: stub.GetTxID(), time: t, now: formatTimestamp(t)}, nil
}

// beginQuery authorises a query caller.
func beginQuery(ctx contractapi.TransactionContextInterface) (*txn, error) {
	caller, err := authorise(ctx, queryRoles...)
	if err != nil {
		return nil, err
	}
	return &txn{stub: ctx.GetStub(), caller: caller}, nil
}

func issuerKey(did string) string      { return issuerKeyPrefix + did }
func grantKey(grantID string) string   { return grantKeyPrefix + grantID }
func decisionKey(txnRef string) string { return decisionKeyPrefix + txnRef }
func parseStoredTime(s string) (time.Time, error) {
	t, err := parseTimestamp(s)
	if err != nil {
		return time.Time{}, ledgerError("parsing a stored timestamp", err)
	}
	return t, nil
}

// load reads key into doc. It returns false if the key does not exist.
func (tx *txn) load(key, docType string, doc any) (bool, error) {
	raw, err := tx.stub.GetState(key)
	if err != nil {
		return false, ledgerError("reading "+docType, err)
	}
	if raw == nil {
		return false, nil
	}
	if err := json.Unmarshal(raw, doc); err != nil {
		return false, ledgerError("decoding "+docType, err)
	}
	return true, nil
}

func (tx *txn) getIssuer(did string) (*Issuer, error) {
	var issuer Issuer
	found, err := tx.load(issuerKey(did), DocTypeIssuer, &issuer)
	if err != nil || !found {
		return nil, err
	}
	if issuer.DocType != DocTypeIssuer {
		return nil, newError(CodeInvalidState, "stored document for issuer %q is not an issuer", did)
	}
	return &issuer, nil
}

func (tx *txn) getGrant(grantID string) (*Grant, error) {
	var grant Grant
	found, err := tx.load(grantKey(grantID), DocTypeGrant, &grant)
	if err != nil || !found {
		return nil, err
	}
	if grant.DocType != DocTypeGrant {
		return nil, newError(CodeInvalidState, "stored document for grant %q is not a grant", grantID)
	}
	return &grant, nil
}

func (tx *txn) requireGrant(grantID string) (*Grant, error) {
	grant, err := tx.getGrant(grantID)
	if err != nil {
		return nil, err
	}
	if grant == nil {
		return nil, newError(CodeNotFound, "grant %q not found", grantID)
	}
	return grant, nil
}

func (tx *txn) getDecision(txnRef string) (*Decision, error) {
	var d Decision
	found, err := tx.load(decisionKey(txnRef), DocTypeDecision, &d)
	if err != nil || !found {
		return nil, err
	}
	if d.DocType != DocTypeDecision {
		return nil, newError(CodeInvalidState, "stored document for decision %q is not a decision", txnRef)
	}
	if d.ReasonCodes == nil {
		d.ReasonCodes = []string{}
	}
	return &d, nil
}

func (tx *txn) requireDecision(txnRef string) (*Decision, error) {
	d, err := tx.getDecision(txnRef)
	if err != nil {
		return nil, err
	}
	if d == nil {
		return nil, newError(CodeNotFound, "decision for txnRef %q not found", txnRef)
	}
	return d, nil
}

// requireGrantOfDecision loads the grant a stored decision belongs to.
func (tx *txn) requireGrantOfDecision(d *Decision) (*Grant, error) {
	grant, err := tx.getGrant(d.GrantID)
	if err != nil {
		return nil, err
	}
	if grant == nil {
		return nil, newError(CodeInvalidState, "grant %q of decision %q is missing", d.GrantID, d.TxnRef)
	}
	return grant, nil
}

// requireBeforeValidUntil checks that ledger time is before validUntil.
func (tx *txn) requireBeforeValidUntil(grant *Grant) error {
	until, err := parseStoredTime(grant.ValidUntil)
	if err != nil {
		return err
	}
	if !tx.time.Before(until) {
		return newError(CodeGrantExpired, "grant %q expired at %s", grant.GrantID, grant.ValidUntil)
	}
	return nil
}

// requireSpendable applies the checks for an APPROVED decision or review: the
// grant is ACTIVE, ledger time is within [validFrom, validUntil), and the
// amount does not exceed the available balance.
func (tx *txn) requireSpendable(grant *Grant, amount int64) error {
	if grant.Status != GrantStatusActive {
		return newError(CodeInvalidState, "grant %q is %s, not ACTIVE", grant.GrantID, grant.Status)
	}
	from, err := parseStoredTime(grant.ValidFrom)
	if err != nil {
		return err
	}
	if tx.time.Before(from) {
		return newError(CodeGrantExpired, "grant %q is not valid until %s", grant.GrantID, grant.ValidFrom)
	}
	if err := tx.requireBeforeValidUntil(grant); err != nil {
		return err
	}
	if amount > grant.availablePaise() {
		return insufficientBalance(grant, amount)
	}
	return nil
}

func insufficientBalance(grant *Grant, amount int64) error {
	return newError(CodeInsufficientBalance, "amount %d paise exceeds the available balance of %d paise on grant %q",
		amount, grant.availablePaise(), grant.GrantID)
}

// put serialises doc and writes it to key.
func (tx *txn) put(key string, doc any) error {
	raw, err := marshalJSON(doc)
	if err != nil {
		return ledgerError("encoding a document", err)
	}
	if err := tx.stub.PutState(key, raw); err != nil {
		return ledgerError("writing "+key, err)
	}
	return nil
}

// emit sets the transaction's single chaincode event.
func (tx *txn) emit(eventType string, data any) error {
	payload, err := marshalJSON(Event{EventType: eventType, TxID: tx.txID, Timestamp: tx.now, Data: data})
	if err != nil {
		return ledgerError("encoding the event", err)
	}
	if err := tx.stub.SetEvent(eventType, payload); err != nil {
		return ledgerError("setting the event", err)
	}
	return nil
}

// commit writes doc to key, emits eventType with doc as data and returns the
// document as JSON.
func (tx *txn) commit(key string, doc any, eventType string) (string, error) {
	if err := tx.put(key, doc); err != nil {
		return "", err
	}
	if err := tx.emit(eventType, doc); err != nil {
		return "", err
	}
	return respond(doc)
}

// listDecisions reads the decision~grant index for grantID.
func (tx *txn) listDecisions(grantID string) ([]*Decision, error) {
	iter, err := tx.stub.GetStateByPartialCompositeKey(DecisionByGrantIndex, []string{grantID})
	if err != nil {
		return nil, ledgerError("querying the decision index", err)
	}
	defer iter.Close()

	decisions := make([]*Decision, 0)
	for iter.HasNext() {
		kv, err := iter.Next()
		if err != nil {
			return nil, ledgerError("iterating the decision index", err)
		}
		_, attrs, err := tx.stub.SplitCompositeKey(kv.Key)
		if err != nil {
			return nil, ledgerError("splitting a decision index key", err)
		}
		if len(attrs) != 2 || attrs[0] != grantID {
			return nil, newError(CodeInvalidState, "malformed decision index entry for grant %q", grantID)
		}
		d, err := tx.getDecision(attrs[1])
		if err != nil {
			return nil, err
		}
		if d == nil {
			return nil, newError(CodeInvalidState, "decision index references missing txnRef %q", attrs[1])
		}
		decisions = append(decisions, d)
	}
	slices.SortFunc(decisions, func(a, b *Decision) int { return strings.Compare(a.TxnRef, b.TxnRef) })
	return decisions, nil
}

// grantHistory reads the key history of a grant.
func (tx *txn) grantHistory(grantID string) ([]HistoryEntry, error) {
	iter, err := tx.stub.GetHistoryForKey(grantKey(grantID))
	if err != nil {
		return nil, ledgerError("querying grant history", err)
	}
	defer iter.Close()

	entries := make([]HistoryEntry, 0)
	for iter.HasNext() {
		m, err := iter.Next()
		if err != nil {
			return nil, ledgerError("iterating grant history", err)
		}
		if err := m.GetTimestamp().CheckValid(); err != nil {
			return nil, ledgerError("reading a history timestamp", err)
		}
		entry := HistoryEntry{
			TxID:      m.GetTxId(),
			Timestamp: formatTimestamp(m.GetTimestamp().AsTime()),
			IsDelete:  m.GetIsDelete(),
		}
		if !m.GetIsDelete() {
			if !json.Valid(m.GetValue()) {
				return nil, newError(CodeInvalidState, "history of grant %q contains an invalid document", grantID)
			}
			entry.Value = json.RawMessage(m.GetValue())
		}
		entries = append(entries, entry)
	}
	return entries, nil
}

// respond serialises a result for return to the client.
func respond(v any) (string, error) {
	raw, err := marshalJSON(v)
	if err != nil {
		return "", ledgerError("encoding the response", err)
	}
	return string(raw), nil
}

// marshalJSON encodes v as compact JSON without HTML escaping, matching
// JavaScript's JSON.stringify for the documents used here.
func marshalJSON(v any) ([]byte, error) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(v); err != nil {
		return nil, err
	}
	return bytes.TrimSuffix(buf.Bytes(), []byte("\n")), nil
}
