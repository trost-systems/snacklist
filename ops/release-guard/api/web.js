import { createRemoteJWKSet, jwtVerify } from 'jose';
import { Refusal } from '../lib/github.mjs';
import { restrict } from '../lib/http.mjs';
import { webDescriptor } from '../lib/publication.mjs';

const issuer = 'https://oidc.vercel.com/peter-trost';
const signingKeys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks'));
export const GET = restrict(async request => {
  // The artifact can be read on GitHub. Its release authorization is
  // separate. Bind the Vercel identity to both immutable IDs.
  const bearer = /^Bearer ([^ ]+)$/.exec(request.headers.get('authorization') || '');
  if (!bearer) throw new Refusal(403, 'Missing production identity');
  let payload;
  try {
    ({ payload } = await jwtVerify(bearer[1], signingKeys, {
      issuer, algorithms: ['RS256'], audience: 'https://vercel.com/peter-trost',
      subject: 'owner:peter-trost:project:family-groceries:environment:production',
      requiredClaims: ['iat', 'exp'], maxTokenAge: '1h',
    }));
  } catch { throw new Refusal(403, 'Invalid production identity'); }
  if (payload.environment !== 'production' || payload.owner_id !== 'team_IudIeLeFCx8U5zncDHnUOczr' ||
      payload.project_id !== 'prj_dTZbqt1ncLhaw33BrPpA2iyCPjDr') {
    throw new Refusal(403, 'Wrong deployment target');
  }
  return webDescriptor(request);
}, ['GET']);
