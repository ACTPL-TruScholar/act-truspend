package contract

// World-state document types. Field order and JSON names follow the DRUNIX
// ledger contract (docs/drunix-ledger.md) exactly; nullable sub-documents are
// pointers so that they serialise as JSON null.

// Document types stored in the docType field.
const (
	DocTypeIssuer   = "issuer"
	DocTypeGrant    = "grant"
	DocTypeDecision = "decision"
)

// Issuer statuses.
const (
	IssuerStatusActive  = "ACTIVE"
	IssuerStatusRevoked = "REVOKED"
)

// Grant statuses.
const (
	GrantStatusPendingEligibility = "PENDING_ELIGIBILITY"
	GrantStatusActive             = "ACTIVE"
	GrantStatusSuspended          = "SUSPENDED"
	GrantStatusClosed             = "CLOSED"
	GrantStatusExpired            = "EXPIRED"
)

// Decision outcomes recorded by RecordDecision.
const (
	DecisionApproved         = "APPROVED"
	DecisionFlagged          = "FLAGGED"
	DecisionApprovalRequired = "APPROVAL_REQUIRED"
	DecisionRejected         = "REJECTED"
)

// Review outcomes recorded by RecordReview.
const (
	ReviewApproved = "APPROVED"
	ReviewRejected = "REJECTED"
)

// CurrencyINR is the only supported currency.
const CurrencyINR = "INR"

// World-state key prefixes and the decision-by-grant index name.
const (
	issuerKeyPrefix   = "ISSUER~"
	grantKeyPrefix    = "GRANT~"
	decisionKeyPrefix = "DECISION~"

	// DecisionByGrantIndex is the composite-key object type for the
	// [grantId, txnRef] index used by ListDecisionsByGrant.
	DecisionByGrantIndex = "decision~grant"
)

// PublicKeyJWK is an Ed25519 public key in JWK form.
type PublicKeyJWK struct {
	Kty string `json:"kty"`
	Crv string `json:"crv"`
	X   string `json:"x"`
}

// Issuer is a trusted credential issuer, stored under ISSUER~{did}.
type Issuer struct {
	DocType      string       `json:"docType"`
	DID          string       `json:"did"`
	Name         string       `json:"name"`
	PublicKeyJWK PublicKeyJWK `json:"publicKeyJwk"`
	// BBSPublicKey verifies the issuer's BBS+ (bbs-2023) credentials; nil if it issues none.
	BBSPublicKey *string `json:"bbsPublicKeyMultibase"`
	Status       string  `json:"status"`
	RegisteredBy string  `json:"registeredBy"`
	RegisteredAt string  `json:"registeredAt"`
	UpdatedAt    string  `json:"updatedAt"`
}

// Eligibility records the verified eligibility presentation of a grant.
type Eligibility struct {
	PresentationHash string `json:"presentationHash"`
	IssuerDID        string `json:"issuerDid"`
	VerifiedAt       string `json:"verifiedAt"`
}

// StudentConsent records the beneficiary's acceptance of the grant terms.
type StudentConsent struct {
	TermsHash  string `json:"termsHash"`
	AcceptedAt string `json:"acceptedAt"`
}

// Grant is a purpose-bound entitlement, stored under GRANT~{grantId}.
type Grant struct {
	DocType           string          `json:"docType"`
	GrantID           string          `json:"grantId"`
	ProgramRef        string          `json:"programRef"`
	InstitutionID     string          `json:"institutionId"`
	BeneficiaryRef    string          `json:"beneficiaryRef"`
	AmountPaise       int64           `json:"amountPaise"`
	Currency          string          `json:"currency"`
	ValidFrom         string          `json:"validFrom"`
	ValidUntil        string          `json:"validUntil"`
	Status            string          `json:"status"`
	ConsentVersion    int64           `json:"consentVersion"`
	ConsentPolicyHash string          `json:"consentPolicyHash"`
	Eligibility       *Eligibility    `json:"eligibility"`
	StudentConsent    *StudentConsent `json:"studentConsent"`
	UtilisedPaise     int64           `json:"utilisedPaise"`
	CreatedBy         string          `json:"createdBy"`
	CreatedAt         string          `json:"createdAt"`
	UpdatedAt         string          `json:"updatedAt"`
}

// availablePaise is the on-chain balance of the grant.
func (g *Grant) availablePaise() int64 {
	return g.AmountPaise - g.UtilisedPaise
}

// Review records the outcome of a manual review of a FLAGGED or
// APPROVAL_REQUIRED decision.
type Review struct {
	Outcome     string `json:"outcome"`
	ReviewerRef string `json:"reviewerRef"`
	NoteHash    string `json:"noteHash"`
	ReviewedAt  string `json:"reviewedAt"`
}

// Utilisation records the payment that consumed an approved decision.
type Utilisation struct {
	PaymentRefHash    string `json:"paymentRefHash"`
	AmountPaise       int64  `json:"amountPaise"`
	BalanceAfterPaise int64  `json:"balanceAfterPaise"`
	RecordedAt        string `json:"recordedAt"`
}

// Decision is an AI-Powered Risk Intelligence transaction decision, stored under
// DECISION~{txnRef}.
type Decision struct {
	DocType      string       `json:"docType"`
	TxnRef       string       `json:"txnRef"`
	GrantID      string       `json:"grantId"`
	AmountPaise  int64        `json:"amountPaise"`
	Category     string       `json:"category"`
	MerchantID   string       `json:"merchantId"`
	Decision     string       `json:"decision"`
	RiskScore    *int         `json:"riskScore"`
	ReasonCodes  []string     `json:"reasonCodes"`
	DecisionHash string       `json:"decisionHash"`
	DecidedAt    string       `json:"decidedAt"`
	Review       *Review      `json:"review"`
	Utilisation  *Utilisation `json:"utilisation"`
}

// effectivelyApproved reports whether the decision may be utilised.
func (d *Decision) effectivelyApproved() bool {
	return d.Decision == DecisionApproved ||
		(d.Review != nil && d.Review.Outcome == ReviewApproved)
}

// UtilisationResult is returned by RecordUtilisation and carried as the data
// of the UtilisationRecorded event.
type UtilisationResult struct {
	Decision *Decision `json:"decision"`
	Grant    *Grant    `json:"grant"`
}

// HistoryEntry is one modification of a grant key, as returned by
// GetGrantHistory. Value is the stored document, or null for a delete.
type HistoryEntry struct {
	TxID      string `json:"txId"`
	Timestamp string `json:"timestamp"`
	IsDelete  bool   `json:"isDelete"`
	Value     any    `json:"value"`
}

// Event is the payload of every chaincode event.
type Event struct {
	EventType string `json:"eventType"`
	TxID      string `json:"txId"`
	Timestamp string `json:"timestamp"`
	Data      any    `json:"data"`
}

// Event names, one per write function.
const (
	EventIssuerRegistered     = "IssuerRegistered"
	EventIssuerRevoked        = "IssuerRevoked"
	EventGrantCreated         = "GrantCreated"
	EventConsentPolicyUpdated = "ConsentPolicyUpdated"
	EventGrantActivated       = "GrantActivated"
	EventTransactionDecided   = "TransactionDecided"
	EventTransactionReviewed  = "TransactionReviewed"
	EventUtilisationRecorded  = "UtilisationRecorded"
	EventGrantStatusChanged   = "GrantStatusChanged"
)
