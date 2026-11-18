package contract

import (
	"reflect"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

// Role is the caller's TruSpend role, taken from the client certificate.
type Role string

// Recognised roles.
const (
	// RoleOperator is the TruSpend platform; it may call every write function
	// for any institution.
	RoleOperator Role = "operator"
	// RoleInstitution may manage only grants of its own institution.
	RoleInstitution Role = "institution"
	// RoleAuditor (sponsor, regulator) may call query functions only.
	RoleAuditor Role = "auditor"
)

// Fabric CA attribute names carried in the caller's enrolment certificate.
const (
	AttrRole          = "truspend.role"
	AttrInstitutionID = "truspend.institutionId"
)

// queryRoles may call every query function.
var queryRoles = []Role{RoleOperator, RoleInstitution, RoleAuditor}

// Caller is the authenticated invoker of a transaction.
type Caller struct {
	Role          Role
	InstitutionID string
}

// callerFromContext reads the caller's role (and, for institutions, the
// institution ID) from the client identity attributes. Callers without a
// recognised role are denied.
func callerFromContext(ctx contractapi.TransactionContextInterface) (*Caller, error) {
	ci := ctx.GetClientIdentity()
	// contractapi stores a typed nil when the creator cannot be parsed, so a
	// plain nil comparison is not sufficient.
	if ci == nil || isNilPointer(ci) {
		return nil, newError(CodeAccessDenied, "caller identity could not be determined")
	}

	value, found, err := ci.GetAttributeValue(AttrRole)
	if err != nil {
		return nil, newError(CodeAccessDenied, "caller attributes could not be read")
	}
	if !found || value == "" {
		return nil, newError(CodeAccessDenied, "caller has no %s attribute", AttrRole)
	}

	role := Role(value)
	switch role {
	case RoleOperator, RoleAuditor:
		return &Caller{Role: role}, nil
	case RoleInstitution:
		instID, found, err := ci.GetAttributeValue(AttrInstitutionID)
		if err != nil {
			return nil, newError(CodeAccessDenied, "caller attributes could not be read")
		}
		if !found || !idPattern.MatchString(instID) {
			return nil, newError(CodeAccessDenied, "institution caller has no valid %s attribute", AttrInstitutionID)
		}
		return &Caller{Role: role, InstitutionID: instID}, nil
	default:
		return nil, newError(CodeAccessDenied, "caller role %q is not recognised", value)
	}
}

// authorise resolves the caller and checks that its role is one of allowed.
func authorise(ctx contractapi.TransactionContextInterface, allowed ...Role) (*Caller, error) {
	caller, err := callerFromContext(ctx)
	if err != nil {
		return nil, err
	}
	for _, r := range allowed {
		if caller.Role == r {
			return caller, nil
		}
	}
	return nil, newError(CodeAccessDenied, "role %q is not authorised to call this function", caller.Role)
}

// checkInstitution verifies that the caller may act on a document belonging
// to institutionID. Operators may act for any institution; institutions only
// for themselves.
func (c *Caller) checkInstitution(institutionID string) error {
	switch c.Role {
	case RoleOperator:
		return nil
	case RoleInstitution:
		if c.InstitutionID == institutionID {
			return nil
		}
		return newError(CodeAccessDenied, "institution %q is not authorised for institution %q", c.InstitutionID, institutionID)
	default:
		return newError(CodeAccessDenied, "role %q is not authorised to call this function", c.Role)
	}
}

func isNilPointer(v any) bool {
	rv := reflect.ValueOf(v)
	return rv.Kind() == reflect.Pointer && rv.IsNil()
}
