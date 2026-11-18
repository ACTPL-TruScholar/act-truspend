package contract

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"math/big"
	"sort"
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/hyperledger/fabric-chaincode-go/v2/pkg/attrmgr"
	"github.com/hyperledger/fabric-chaincode-go/v2/pkg/cid"
	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
	"github.com/hyperledger/fabric-protos-go-apiv2/ledger/queryresult"
	"github.com/hyperledger/fabric-protos-go-apiv2/msp"
	"google.golang.org/protobuf/proto"
	"google.golang.org/protobuf/types/known/timestamppb"
)

// fakeStub is an in-memory ChaincodeStubInterface that mimics Fabric
// semantics relevant to the contract: reads see only committed state (no
// read-your-writes), writes are buffered until the transaction commits, a
// failed transaction is rolled back, range scans are key-ordered and key
// history is returned newest first (Fabric 2.x). Methods the contract does
// not use are left to the embedded nil interface and panic if called.
type fakeStub struct {
	shim.ChaincodeStubInterface

	state   map[string][]byte
	pending map[string][]byte
	history map[string][]*queryresult.KeyModification // oldest first

	txID    string
	ts      *timestamppb.Timestamp
	events  []fakeEvent
	fn      string
	args    []string
	creator []byte

	openIterators    int
	reverseRangeScan bool
	getStateErr      error
}

type fakeEvent struct {
	name    string
	payload []byte
}

func newFakeStub() *fakeStub {
	return &fakeStub{
		state:   map[string][]byte{},
		history: map[string][]*queryresult.KeyModification{},
	}
}

func (s *fakeStub) beginTx(txID string, ts time.Time) {
	s.txID = txID
	s.ts = timestamppb.New(ts)
	s.pending = map[string][]byte{}
	s.events = nil
}

func (s *fakeStub) commit() {
	for _, k := range sortedKeys(s.pending) {
		v := s.pending[k]
		s.state[k] = v
		s.history[k] = append(s.history[k], &queryresult.KeyModification{
			TxId: s.txID, Value: v, Timestamp: s.ts, IsDelete: false,
		})
	}
	s.pending = nil
}

func (s *fakeStub) rollback() { s.pending = nil }

func (s *fakeStub) GetTxID() string                                 { return s.txID }
func (s *fakeStub) GetTxTimestamp() (*timestamppb.Timestamp, error) { return s.ts, nil }
func (s *fakeStub) GetFunctionAndParameters() (string, []string)    { return s.fn, s.args }
func (s *fakeStub) GetCreator() ([]byte, error)                     { return s.creator, nil }

func (s *fakeStub) GetState(key string) ([]byte, error) {
	if s.getStateErr != nil {
		return nil, s.getStateErr
	}
	v, ok := s.state[key]
	if !ok {
		return nil, nil
	}
	return append([]byte(nil), v...), nil
}

func (s *fakeStub) PutState(key string, value []byte) error {
	switch {
	case s.pending == nil:
		return errors.New("PutState called outside a transaction")
	case key == "":
		return errors.New("key must not be an empty string")
	case !utf8.ValidString(key):
		return errors.New("key must be valid UTF-8")
	case len(value) == 0:
		return errors.New("value must not be empty (empty writes are deletes in Fabric)")
	}
	s.pending[key] = append([]byte(nil), value...)
	return nil
}

func (s *fakeStub) SetEvent(name string, payload []byte) error {
	if name == "" {
		return errors.New("event name can not be empty string")
	}
	s.events = append(s.events, fakeEvent{name: name, payload: append([]byte(nil), payload...)})
	return nil
}

func (s *fakeStub) CreateCompositeKey(objectType string, attributes []string) (string, error) {
	return shim.CreateCompositeKey(objectType, attributes)
}

func (s *fakeStub) SplitCompositeKey(key string) (string, []string, error) {
	return (&shim.ChaincodeStub{}).SplitCompositeKey(key)
}

func (s *fakeStub) GetStateByPartialCompositeKey(objectType string, attributes []string) (shim.StateQueryIteratorInterface, error) {
	prefix, err := shim.CreateCompositeKey(objectType, attributes)
	if err != nil {
		return nil, err
	}
	var items []*queryresult.KV
	for _, k := range sortedKeys(s.state) {
		if strings.HasPrefix(k, prefix) {
			items = append(items, &queryresult.KV{Key: k, Value: s.state[k]})
		}
	}
	if s.reverseRangeScan {
		for i, j := 0, len(items)-1; i < j; i, j = i+1, j-1 {
			items[i], items[j] = items[j], items[i]
		}
	}
	s.openIterators++
	return &fakeStateIterator{stub: s, items: items}, nil
}

func (s *fakeStub) GetHistoryForKey(key string) (shim.HistoryQueryIteratorInterface, error) {
	entries := s.history[key]
	items := make([]*queryresult.KeyModification, len(entries))
	for i, e := range entries {
		items[len(entries)-1-i] = e
	}
	s.openIterators++
	return &fakeHistoryIterator{stub: s, items: items}, nil
}

type fakeStateIterator struct {
	stub   *fakeStub
	items  []*queryresult.KV
	pos    int
	closed bool
}

func (it *fakeStateIterator) HasNext() bool { return !it.closed && it.pos < len(it.items) }

func (it *fakeStateIterator) Next() (*queryresult.KV, error) {
	if !it.HasNext() {
		return nil, errors.New("no more items")
	}
	it.pos++
	return it.items[it.pos-1], nil
}

func (it *fakeStateIterator) Close() error {
	if !it.closed {
		it.closed = true
		it.stub.openIterators--
	}
	return nil
}

type fakeHistoryIterator struct {
	stub   *fakeStub
	items  []*queryresult.KeyModification
	pos    int
	closed bool
}

func (it *fakeHistoryIterator) HasNext() bool { return !it.closed && it.pos < len(it.items) }

func (it *fakeHistoryIterator) Next() (*queryresult.KeyModification, error) {
	if !it.HasNext() {
		return nil, errors.New("no more items")
	}
	it.pos++
	return it.items[it.pos-1], nil
}

func (it *fakeHistoryIterator) Close() error {
	if !it.closed {
		it.closed = true
		it.stub.openIterators--
	}
	return nil
}

func sortedKeys(m map[string][]byte) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

// fakeIdentity is a cid.ClientIdentity with fixed attributes.
type fakeIdentity struct {
	attrs map[string]string
	err   error
}

var _ cid.ClientIdentity = (*fakeIdentity)(nil)

func (f *fakeIdentity) GetID() (string, error)    { return "x509::CN=test-client::CN=test-ca", nil }
func (f *fakeIdentity) GetMSPID() (string, error) { return "TruSpendMSP", nil }

func (f *fakeIdentity) GetAttributeValue(name string) (string, bool, error) {
	if f.err != nil {
		return "", false, f.err
	}
	v, ok := f.attrs[name]
	return v, ok, nil
}

func (f *fakeIdentity) AssertAttributeValue(name, value string) error {
	v, ok, err := f.GetAttributeValue(name)
	if err != nil {
		return err
	}
	if !ok || v != value {
		return fmt.Errorf("attribute %s does not have value %s", name, value)
	}
	return nil
}

func (f *fakeIdentity) GetX509Certificate() (*x509.Certificate, error) { return nil, nil }

// fakeContext is a contractapi.TransactionContextInterface.
type fakeContext struct {
	stub *fakeStub
	ci   cid.ClientIdentity
}

var _ contractapi.TransactionContextInterface = (*fakeContext)(nil)

func (c *fakeContext) GetStub() shim.ChaincodeStubInterface  { return c.stub }
func (c *fakeContext) GetClientIdentity() cid.ClientIdentity { return c.ci }

func identityWith(attrs map[string]string) cid.ClientIdentity {
	return &fakeIdentity{attrs: attrs}
}

func operatorIdentity() cid.ClientIdentity {
	return identityWith(map[string]string{AttrRole: "operator"})
}

func auditorIdentity() cid.ClientIdentity {
	return identityWith(map[string]string{AttrRole: "auditor"})
}

func institutionIdentity(institutionID string) cid.ClientIdentity {
	return identityWith(map[string]string{AttrRole: "institution", AttrInstitutionID: institutionID})
}

// newCreator builds a serialised Fabric identity whose self-signed X.509
// certificate carries Fabric CA attributes, for end-to-end tests through
// contractapi and pkg/cid.
func newCreator(t *testing.T, attrs map[string]string) []byte {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	attrJSON, err := json.Marshal(map[string]any{"attrs": attrs})
	if err != nil {
		t.Fatal(err)
	}
	tmpl := &x509.Certificate{
		SerialNumber:    big.NewInt(1),
		Subject:         pkix.Name{CommonName: "test-client", Organization: []string{"TruSpend Test"}},
		NotBefore:       testNow.Add(-time.Hour),
		NotAfter:        testNow.Add(24 * time.Hour),
		ExtraExtensions: []pkix.Extension{{Id: attrmgr.AttrOID, Value: attrJSON}},
	}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	pemBytes := pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})
	creator, err := proto.Marshal(&msp.SerializedIdentity{Mspid: "TruSpendMSP", IdBytes: pemBytes})
	if err != nil {
		t.Fatal(err)
	}
	return creator
}
