// Guard deploys independently of the runner. Both must know the same
// reviewed listing, including the exact internal build and upload attempt.
import { owner, Refusal } from './github.mjs';
import plan from './store-listing.json' with { type: 'json' };

export function listingFor(row) {
  if (row.build !== plan.build && row.listing === undefined) return undefined;
  if (!['run', 'attempt', 'version', 'build', 'sha'].every(k => row[k] === plan[k]) ||
      !/^[a-f0-9]{64}$/.test(plan.sha256) || row.listing !== undefined && row.listing !== plan.sha256) {
    throw new Refusal(409, 'Listing plan changed. Verify the exact candidate and approved store files.');
  }
  return plan.sha256;
}

export function approveListing(row, body) {
  const digest = listingFor(row);
  if (body.listing !== digest || digest && !row.listing && (row.approvedAt || row.phase !== 'qualified')) {
    throw new Refusal(409, 'Review the current listing before submission');
  }
  if (digest) row.listing = digest;
}

// A GitHub rollout job checks the *prior* owner decision while its own
// rollout is still pending. Its signed job and review are checked in bound().
export function verifyListing(row, proof, status = 'approved') {
  const digest = listingFor(row);
  if (proof !== digest || digest && (row.listing !== digest || row.approvedBy !== owner ||
      !Number.isSafeInteger(row.approvedAt) || row.status !== status)) {
    throw new Refusal(409, 'Store files or approval differ from this controller');
  }
}
