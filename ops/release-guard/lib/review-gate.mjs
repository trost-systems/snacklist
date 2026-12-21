import { createHash } from 'node:crypto';

// Shared with the workflow lint. The only job this separate test can admit
// has no checkout, credentials, OIDC token, script input or GitHub scopes.
export const rehearsalPath = '.github/workflows/review-gate.yml';
export function matchesRehearsal(source) {
  return createHash('sha256').update(source).digest('hex') ===
    'ab23989ebfcab7d1096f0aee10aac97a43564726217c3ab05d4b066a23a5aa56';
}
