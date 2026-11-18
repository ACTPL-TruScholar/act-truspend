import { createDiscloseCryptosuite, createSignCryptosuite, createVerifyCryptosuite } from '@digitalbazaar/bbs-2023-cryptosuite';
import { contexts as credentialContexts } from '@digitalbazaar/credentials-context';
import { DataIntegrityProof } from '@digitalbazaar/data-integrity';
import { contexts as multikeyContexts } from '@digitalbazaar/multikey-context';
import * as vc from '@digitalbazaar/vc';
import didContext from 'did-context';
import jsigs from 'jsonld-signatures';
import context from './contexts/student-eligibility-v1.json' with { type: 'json' };

export const STUDENT_CONTEXT = 'urn:truspend:contexts:student-eligibility:v1';

// Resolve only pinned contexts and the issuer supplied by the caller. Never fetch arbitrary URLs
// found in a presentation (which would allow SSRF and changing JSON-LD term definitions).
export function documentLoaderFor(issuerDocument) {
  const documents = new Map([...credentialContexts, ...multikeyContexts, ...didContext.contexts, [STUDENT_CONTEXT, context]]);
  if (issuerDocument) {
    documents.set(issuerDocument.id, issuerDocument);
    for (const key of issuerDocument.verificationMethod ?? []) {
      documents.set(key.id, { '@context': 'https://w3id.org/security/multikey/v1', ...key });
    }
  }
  return async (url) => {
    if (!documents.has(url)) throw new Error('Unrecognised JSON-LD document');
    return { contextUrl: null, documentUrl: url, document: structuredClone(documents.get(url)) };
  };
}

export async function signBbsCredential(credential, keyPair, issuerDocument) {
  const suite = new DataIntegrityProof({
    signer: keyPair.signer(),
    cryptosuite: createSignCryptosuite({
      mandatoryPointers: ['/id', '/type', '/issuer', '/validFrom', '/validUntil', '/credentialSubject/id', '/credentialStatus'],
    }),
  });
  suite.verificationMethod = keyPair.id;
  return vc.issue({ credential, suite, documentLoader: documentLoaderFor(issuerDocument) });
}

export function presentationHeader({ nonce, audience }) {
  return new TextEncoder().encode(JSON.stringify([nonce, audience]));
}

export async function deriveBbsCredential(credential, disclose, request) {
  return vc.derive({
    verifiableCredential: credential,
    suite: new DataIntegrityProof({ cryptosuite: createDiscloseCryptosuite({
      selectivePointers: disclose.map((name) => `/credentialSubject/${name}`),
      presentationHeader: presentationHeader(request),
    }) }),
    documentLoader: documentLoaderFor(),
  });
}

export async function verifyBbsCredential(credential, issuerDocument, request) {
  try {
    const result = await vc.verifyCredential({
      credential,
      suite: new DataIntegrityProof({ cryptosuite: createVerifyCryptosuite({ expectedPresentationHeader: presentationHeader(request) }) }),
      documentLoader: documentLoaderFor(issuerDocument),
      purpose: new jsigs.purposes.AssertionProofPurpose(),
      now: request.now,
      // VerifierService checks the signed status list independently after proof verification.
      checkStatus: async () => ({ verified: true }),
    });
    return result.verified === true;
  } catch {
    return false;
  }
}
