// Command truspend runs the TruSpend chaincode.
//
// By default it is launched by the peer (Fabric golang builder). When both
// CHAINCODE_SERVER_ADDRESS and CHAINCODE_ID are set it runs as an external
// Chaincode-as-a-Service (CCaaS) gRPC server instead, following the
// fabric-samples CCaaS pattern.
//
// CCaaS TLS is enabled by default and configured with:
//
//	CHAINCODE_TLS_DISABLED   "true" to disable TLS (local development only)
//	CHAINCODE_TLS_KEY        path to the server private key (PEM)
//	CHAINCODE_TLS_CERT       path to the server certificate (PEM)
//	CHAINCODE_CLIENT_CA_CERT optional path to the CA certificate used to
//	                         verify the connecting peer (mutual TLS)
package main

import (
	"fmt"
	"log"
	"os"
	"strconv"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"

	"github.com/ACTPL-TruScholar/act-truspend/network/chaincode/truspend-go/contract"
)

func main() {
	cc, err := contractapi.NewChaincode(contract.NewContract())
	if err != nil {
		log.Fatalf("creating TruSpend chaincode: %v", err)
	}

	address := os.Getenv("CHAINCODE_SERVER_ADDRESS")
	ccid := os.Getenv("CHAINCODE_ID")

	switch {
	case address == "" && ccid == "":
		if err := cc.Start(); err != nil {
			log.Fatalf("starting TruSpend chaincode: %v", err)
		}
	case address != "" && ccid != "":
		tlsProps, err := tlsProperties()
		if err != nil {
			log.Fatalf("configuring chaincode server TLS: %v", err)
		}
		server := &shim.ChaincodeServer{
			CCID:     ccid,
			Address:  address,
			CC:       cc,
			TLSProps: tlsProps,
		}
		log.Printf("starting TruSpend chaincode server on %s (TLS disabled: %t)", address, tlsProps.Disabled)
		if err := server.Start(); err != nil {
			log.Fatalf("starting TruSpend chaincode server: %v", err)
		}
	default:
		log.Fatal("CHAINCODE_SERVER_ADDRESS and CHAINCODE_ID must both be set for Chaincode-as-a-Service, or both unset for peer-launched mode")
	}
}

// tlsProperties reads the CCaaS TLS configuration from the environment.
func tlsProperties() (shim.TLSProperties, error) {
	disabled := false
	if v := os.Getenv("CHAINCODE_TLS_DISABLED"); v != "" {
		b, err := strconv.ParseBool(v)
		if err != nil {
			return shim.TLSProperties{}, fmt.Errorf("CHAINCODE_TLS_DISABLED: %w", err)
		}
		disabled = b
	}
	if disabled {
		return shim.TLSProperties{Disabled: true}, nil
	}

	keyPath := os.Getenv("CHAINCODE_TLS_KEY")
	certPath := os.Getenv("CHAINCODE_TLS_CERT")
	if keyPath == "" || certPath == "" {
		return shim.TLSProperties{}, fmt.Errorf("CHAINCODE_TLS_KEY and CHAINCODE_TLS_CERT are required unless CHAINCODE_TLS_DISABLED=true")
	}
	key, err := os.ReadFile(keyPath)
	if err != nil {
		return shim.TLSProperties{}, fmt.Errorf("reading CHAINCODE_TLS_KEY: %w", err)
	}
	cert, err := os.ReadFile(certPath)
	if err != nil {
		return shim.TLSProperties{}, fmt.Errorf("reading CHAINCODE_TLS_CERT: %w", err)
	}
	props := shim.TLSProperties{Key: key, Cert: cert}
	if caPath := os.Getenv("CHAINCODE_CLIENT_CA_CERT"); caPath != "" {
		ca, err := os.ReadFile(caPath)
		if err != nil {
			return shim.TLSProperties{}, fmt.Errorf("reading CHAINCODE_CLIENT_CA_CERT: %w", err)
		}
		props.ClientCACerts = ca
	}
	return props, nil
}
