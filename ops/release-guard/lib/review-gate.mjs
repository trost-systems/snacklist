import { createHash } from 'node:crypto';

// Shared with the workflow lint. The only job this separate test can admit
// has no checkout, credentials, OIDC token, script input or GitHub scopes.
export const rehearsalPath = '.github/workflows/review-gate.yml';
export const rolloutPath = '.github/workflows/rollout-gate.yml';
export function matchesRehearsal(source, file = rehearsalPath) {
  const hash = createHash('sha256').update(source).digest('hex');
  if (file === rolloutPath) return hash === '9ccbf1399c16fb2a0fa7b1a124732e99b80bef45f18a416d82e0c48a5748a763';
  return file === rehearsalPath && hash === 'ab23989ebfcab7d1096f0aee10aac97a43564726217c3ab05d4b066a23a5aa56';
}
