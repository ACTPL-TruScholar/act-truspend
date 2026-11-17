package contract

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"reflect"
	"regexp"
	"strings"
	"time"
)

// Field formats from the DRUNIX ledger contract.
var (
	idPattern          = regexp.MustCompile(`^[A-Za-z0-9_-]{3,64}$`)
	hashPattern        = regexp.MustCompile(`^[a-f0-9]{64}$`)
	categoryPattern    = regexp.MustCompile(`^[A-Z_]{2,40}$`)
	reasonCodePattern  = regexp.MustCompile(`^[A-Z_]{2,60}$`)
	reviewerRefPattern = regexp.MustCompile(`^[A-Za-z0-9:_-]{1,128}$`)
	jwkXPattern        = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
	// bbsKeyPattern is a BLS12-381 G2 public key as a Multikey (multicodec 0xeb01, base58btc).
	bbsKeyPattern = regexp.MustCompile(`^zUC7[1-9A-HJ-NP-Za-km-z]{120,140}$`)
	// didPattern follows the W3C DID Core syntax:
	// "did:" method-name ":" method-specific-id.
	didPattern = regexp.MustCompile(`^did:[a-z0-9]+:(?:(?:[A-Za-z0-9._-]|%[0-9A-Fa-f]{2})*:)*(?:[A-Za-z0-9._-]|%[0-9A-Fa-f]{2})+$`)
	// timestampPattern is the canonical UTC form produced by JavaScript's
	// Date.prototype.toISOString and by formatLedgerTime.
	timestampPattern = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$`)
)

// Numeric and length limits.
const (
	minAmountPaise    = 1
	maxAmountPaise    = 1_000_000_000_000 // 10^12 paise
	maxDIDLength      = 200
	maxTextLength     = 200
	maxReasonCodes    = 20
	minRiskScore      = 0
	maxRiskScore      = 100
	maxSafeInteger    = 1<<53 - 1 // largest integer exactly representable in JavaScript
	timestampLayout   = "2006-01-02T15:04:05.000Z07:00"
	jwkKeyTypeOKP     = "OKP"
	jwkCurveEd25519   = "Ed25519"
	idPatternText     = `^[A-Za-z0-9_-]{3,64}$`
	hashPatternText   = "64 lowercase hexadecimal characters"
	reasonCodePattTxt = `^[A-Z_]{2,60}$`
)

// decodeInput strictly decodes a write-function argument into dst, which must
// be a pointer to a struct. It rejects malformed JSON, non-object input,
// unknown fields (including keys that differ from the contract only by case),
// duplicate keys, wrongly typed values and trailing data.
func decodeInput(input string, dst any) error {
	dec := json.NewDecoder(strings.NewReader(input))
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return describeDecodeError(err)
	}
	if _, err := dec.Token(); !errors.Is(err, io.EOF) {
		return newError(CodeInvalidArgument, "input must contain a single JSON object")
	}

	// encoding/json matches keys case-insensitively and keeps the last of
	// duplicate keys; the contract requires exact, unique field names.
	walker := json.NewDecoder(strings.NewReader(input))
	tok, err := walker.Token()
	if err != nil {
		return newError(CodeInvalidArgument, "input must be a JSON object")
	}
	if d, ok := tok.(json.Delim); !ok || d != '{' {
		return newError(CodeInvalidArgument, "input must be a JSON object")
	}
	return checkObjectKeys(walker, reflect.TypeOf(dst).Elem(), "")
}

// describeDecodeError converts encoding/json errors into INVALID_ARGUMENT.
func describeDecodeError(err error) error {
	var ce *Error
	var typeErr *json.UnmarshalTypeError
	var syntaxErr *json.SyntaxError
	switch {
	case errors.As(err, &ce):
		return ce
	case errors.As(err, &typeErr):
		if typeErr.Field == "" {
			return newError(CodeInvalidArgument, "input must be a JSON object")
		}
		return newError(CodeInvalidArgument, "%s has an invalid type or value (%s)", typeErr.Field, typeErr.Value)
	case errors.As(err, &syntaxErr), errors.Is(err, io.EOF), errors.Is(err, io.ErrUnexpectedEOF):
		return newError(CodeInvalidArgument, "input is not valid JSON")
	default:
		// Includes `json: unknown field "x"`.
		return newError(CodeInvalidArgument, "invalid input: %s", strings.TrimPrefix(err.Error(), "json: "))
	}
}

// checkObjectKeys walks the remainder of a JSON object whose opening brace has
// been consumed, verifying that every key exactly matches a json tag of the
// struct type t and appears only once. Nested structs are checked
// recursively.
func checkObjectKeys(dec *json.Decoder, t reflect.Type, path string) error {
	seen := make(map[string]bool)
	for dec.More() {
		tok, err := dec.Token()
		if err != nil {
			return newError(CodeInvalidArgument, "input is not valid JSON")
		}
		key, _ := tok.(string)
		name := path + key
		if seen[key] {
			return newError(CodeInvalidArgument, "duplicate field %q", name)
		}
		seen[key] = true
		ft, ok := fieldTypeByTag(t, key)
		if !ok {
			return newError(CodeInvalidArgument, "invalid input: unknown field %q", name)
		}
		if err := checkValue(dec, ft, name+"."); err != nil {
			return err
		}
	}
	if _, err := dec.Token(); err != nil { // closing brace
		return newError(CodeInvalidArgument, "input is not valid JSON")
	}
	return nil
}

// checkValue consumes one JSON value. Objects are key-checked when t is a
// struct (or pointer to struct); arrays recurse with the element type.
func checkValue(dec *json.Decoder, t reflect.Type, path string) error {
	tok, err := dec.Token()
	if err != nil {
		return newError(CodeInvalidArgument, "input is not valid JSON")
	}
	d, ok := tok.(json.Delim)
	if !ok {
		return nil // scalar
	}
	for t != nil && t.Kind() == reflect.Pointer {
		t = t.Elem()
	}
	switch d {
	case '{':
		if t != nil && t.Kind() == reflect.Struct {
			return checkObjectKeys(dec, t, path)
		}
		for dec.More() {
			if _, err := dec.Token(); err != nil { // key
				return newError(CodeInvalidArgument, "input is not valid JSON")
			}
			if err := checkValue(dec, nil, path); err != nil {
				return err
			}
		}
	case '[':
		var elem reflect.Type
		if t != nil && (t.Kind() == reflect.Slice || t.Kind() == reflect.Array) {
			elem = t.Elem()
		}
		for dec.More() {
			if err := checkValue(dec, elem, path); err != nil {
				return err
			}
		}
	}
	if _, err := dec.Token(); err != nil { // closing delimiter
		return newError(CodeInvalidArgument, "input is not valid JSON")
	}
	return nil
}

// fieldTypeByTag returns the type of the struct field whose json tag name is
// exactly key.
func fieldTypeByTag(t reflect.Type, key string) (reflect.Type, bool) {
	for i := 0; i < t.NumField(); i++ {
		f := t.Field(i)
		name, _, _ := strings.Cut(f.Tag.Get("json"), ",")
		if name == key {
			return f.Type, true
		}
	}
	return nil, false
}

// validator validates input fields in order and keeps the first failure.
type validator struct {
	err error
}

func (v *validator) fail(format string, args ...any) {
	if v.err == nil {
		v.err = newError(CodeInvalidArgument, format, args...)
	}
}

// required returns the string value of p, recording an error if it is
// missing or null.
func (v *validator) required(name string, p *string) (string, bool) {
	if v.err != nil {
		return "", false
	}
	if p == nil {
		v.fail("%s is required", name)
		return "", false
	}
	return *p, true
}

func (v *validator) pattern(name string, p *string, re *regexp.Regexp, desc string) string {
	s, ok := v.required(name, p)
	if !ok {
		return ""
	}
	if !re.MatchString(s) {
		v.fail("%s must match %s", name, desc)
		return ""
	}
	return s
}

// id validates grantId, txnRef, institutionId, programRef and merchantId.
func (v *validator) id(name string, p *string) string {
	return v.pattern(name, p, idPattern, idPatternText)
}

// hash validates a lowercase hex SHA-256 value.
func (v *validator) hash(name string, p *string) string {
	return v.pattern(name, p, hashPattern, hashPatternText)
}

// did validates a decentralised identifier.
func (v *validator) did(name string, p *string) string {
	s, ok := v.required(name, p)
	if !ok {
		return ""
	}
	if err := validateDID(s); err != nil {
		v.fail("%s %s", name, err.Error())
		return ""
	}
	return s
}

// text validates a free-text field of 1 to maxLen characters.
func (v *validator) text(name string, p *string, maxLen int) string {
	s, ok := v.required(name, p)
	if !ok {
		return ""
	}
	if n := jsLength(s); n < 1 || n > maxLen {
		v.fail("%s must be 1-%d characters", name, maxLen)
		return ""
	}
	return s
}

// oneOf validates an enumerated string.
func (v *validator) oneOf(name string, p *string, allowed ...string) string {
	s, ok := v.required(name, p)
	if !ok {
		return ""
	}
	for _, a := range allowed {
		if s == a {
			return s
		}
	}
	v.fail("%s must be one of %s", name, strings.Join(allowed, ", "))
	return ""
}

// amount validates an integer paise amount in [1, 10^12].
func (v *validator) amount(name string, p *int64) int64 {
	if v.err != nil {
		return 0
	}
	if p == nil {
		v.fail("%s is required", name)
		return 0
	}
	if *p < minAmountPaise || *p > maxAmountPaise {
		v.fail("%s must be an integer between %d and %d paise", name, minAmountPaise, maxAmountPaise)
		return 0
	}
	return *p
}

// timestamp validates a canonical UTC timestamp and returns it parsed.
func (v *validator) timestamp(name string, p *string) (string, time.Time) {
	s, ok := v.required(name, p)
	if !ok {
		return "", time.Time{}
	}
	t, err := parseTimestamp(s)
	if err != nil {
		v.fail("%s must be a UTC timestamp in the form YYYY-MM-DDTHH:MM:SS.sssZ", name)
		return "", time.Time{}
	}
	return s, t
}

// bbsPublicKey validates a required, nullable BLS12-381 G2 Multikey.
func (v *validator) bbsPublicKey(name string, raw json.RawMessage) *string {
	if v.err != nil {
		return nil
	}
	if len(raw) == 0 {
		v.fail("%s is required (use null when the issuer has no BBS+ key)", name)
		return nil
	}
	if bytes.Equal(bytes.TrimSpace(raw), []byte("null")) {
		return nil
	}
	var key string
	if err := json.Unmarshal(raw, &key); err != nil || !bbsKeyPattern.MatchString(key) {
		v.fail("%s must be null or a BLS12-381 G2 Multikey (zUC7...)", name)
		return nil
	}
	return &key
}

// riskScore validates a required, nullable integer in [0, 100].
func (v *validator) riskScore(name string, raw json.RawMessage) *int {
	if v.err != nil {
		return nil
	}
	if len(raw) == 0 {
		v.fail("%s is required (use null when no score is available)", name)
		return nil
	}
	if bytes.Equal(bytes.TrimSpace(raw), []byte("null")) {
		return nil
	}
	var n int64
	if err := json.Unmarshal(raw, &n); err != nil || n < minRiskScore || n > maxRiskScore {
		v.fail("%s must be an integer between %d and %d, or null", name, minRiskScore, maxRiskScore)
		return nil
	}
	score := int(n)
	return &score
}

// reasonCodes validates a required array of 0-20 reason codes.
func (v *validator) reasonCodes(name string, codes []string) []string {
	if v.err != nil {
		return nil
	}
	if codes == nil {
		v.fail("%s is required (use [] when there are none)", name)
		return nil
	}
	if len(codes) > maxReasonCodes {
		v.fail("%s must contain at most %d entries", name, maxReasonCodes)
		return nil
	}
	for i, c := range codes {
		if !reasonCodePattern.MatchString(c) {
			v.fail("%s[%d] must match %s", name, i, reasonCodePattTxt)
			return nil
		}
	}
	return append([]string{}, codes...)
}

// jwk validates an Ed25519 public key JWK.
func (v *validator) jwk(name string, in *jwkInput) PublicKeyJWK {
	if v.err != nil {
		return PublicKeyJWK{}
	}
	if in == nil {
		v.fail("%s is required", name)
		return PublicKeyJWK{}
	}
	kty := v.oneOf(name+".kty", in.Kty, jwkKeyTypeOKP)
	crv := v.oneOf(name+".crv", in.Crv, jwkCurveEd25519)
	x := v.pattern(name+".x", in.X, jwkXPattern, "43 base64url characters")
	return PublicKeyJWK{Kty: kty, Crv: crv, X: x}
}

// positiveVersion validates a consent version number.
func (v *validator) positiveVersion(name string, p *int64) int64 {
	if v.err != nil {
		return 0
	}
	if p == nil {
		v.fail("%s is required", name)
		return 0
	}
	if *p < 1 || *p > maxSafeInteger {
		v.fail("%s must be a positive integer", name)
		return 0
	}
	return *p
}

// validateDID checks the DID syntax and length.
func validateDID(s string) error {
	if !strings.HasPrefix(s, "did:") {
		return errors.New(`must start with "did:"`)
	}
	if len(s) > maxDIDLength {
		return fmt.Errorf("must be at most %d characters", maxDIDLength)
	}
	if !didPattern.MatchString(s) {
		return errors.New("must be a valid DID (did:<method>:<method-specific-id>)")
	}
	return nil
}

// validateQueryID validates a plain-string query argument.
func validateQueryID(name, value string) error {
	if !idPattern.MatchString(value) {
		return newError(CodeInvalidArgument, "%s must match %s", name, idPatternText)
	}
	return nil
}

// parseTimestamp parses a canonical UTC timestamp, rejecting any other form.
func parseTimestamp(s string) (time.Time, error) {
	if !timestampPattern.MatchString(s) {
		return time.Time{}, fmt.Errorf("timestamp %q is not in canonical form", s)
	}
	t, err := time.Parse(timestampLayout, s)
	if err != nil {
		return time.Time{}, err
	}
	if formatTimestamp(t) != s {
		return time.Time{}, fmt.Errorf("timestamp %q is not in canonical form", s)
	}
	return t, nil
}

// formatTimestamp renders t as RFC 3339 UTC with millisecond precision.
func formatTimestamp(t time.Time) string {
	return t.UTC().Format(timestampLayout)
}

// jsLength counts UTF-16 code units, matching JavaScript's String.length so
// that length limits agree with the API simulator.
func jsLength(s string) int {
	n := 0
	for _, r := range s {
		if r > 0xFFFF {
			n += 2
		} else {
			n++
		}
	}
	return n
}
