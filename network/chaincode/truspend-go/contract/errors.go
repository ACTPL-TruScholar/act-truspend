package contract

import (
	"errors"
	"fmt"
)

// Code is a machine-readable error code. Every error returned by the contract
// is rendered as "<CODE>: <message>" so that the API can map it consistently
// for both the Fabric chaincode and the local DRUNIX simulator.
type Code string

// Error codes defined by the DRUNIX ledger contract.
const (
	CodeInvalidArgument     Code = "INVALID_ARGUMENT"
	CodeAccessDenied        Code = "ACCESS_DENIED"
	CodeAlreadyExists       Code = "ALREADY_EXISTS"
	CodeNotFound            Code = "NOT_FOUND"
	CodeInvalidState        Code = "INVALID_STATE"
	CodeGrantExpired        Code = "GRANT_EXPIRED"
	CodeInsufficientBalance Code = "INSUFFICIENT_BALANCE"
	CodeIssuerNotTrusted    Code = "ISSUER_NOT_TRUSTED"
)

// Error is a contract error carrying one of the defined codes.
type Error struct {
	Code    Code
	Message string
}

// Error renders the error in the "<CODE>: <message>" wire format.
func (e *Error) Error() string {
	return string(e.Code) + ": " + e.Message
}

// newError builds a contract error with a formatted message.
func newError(code Code, format string, args ...any) error {
	return &Error{Code: code, Message: fmt.Sprintf(format, args...)}
}

// ledgerError wraps an unexpected ledger or encoding failure. The contract
// defines no dedicated internal-error code, so these are reported as
// INVALID_STATE (the world state could not be read or written as expected).
func ledgerError(op string, err error) error {
	return newError(CodeInvalidState, "ledger error while %s: %v", op, err)
}

// ErrorCode extracts the contract error code from err, or "" if err is not a
// contract error.
func ErrorCode(err error) Code {
	var ce *Error
	if errors.As(err, &ce) {
		return ce.Code
	}
	return ""
}
