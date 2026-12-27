# Sharing a list

Open the list picker, manage one list and choose **Share list**. An owner
or admin can send one person a seven-day invitation as a link, code or QR.
All three forms represent the same invitation. Only that list is shared.
A shopper can also invite someone they already shop with on another list.
An existing group link can be revoked. New invitations are single-use.

Check approval, cancellation, revocation and leaving on two accounts. Remove
access with the guest offline and confirm a reconnect clears the revoked
list without affecting private lists. The last member must confirm deletion.
The shopper chooses a capture destination separately from the open list.

Last verified on 27 December 2026 in local Flutter tests based on `33d0999d` with the list-only changes.

## Driving it with Playwright

Use a fresh account on the isolated local stack. Run
`scripts/verify.sh --only e2e -- tests/independent-lists.spec.ts` for
list setup and two-device sharing. Check approvals and claims with
`tests/club.spec.ts`. Check switching and capture with
`tests/list-memberships.spec.ts`. For an upgrade with queued writes,
follow [the mixed-version proof](../../../../docs/INDEPENDENT_LISTS.md).
