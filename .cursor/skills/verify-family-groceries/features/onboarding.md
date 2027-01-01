# Getting started

Choose **Get started**, then **New list** or **Join with a code**. On a
signed-in account without lists the welcome screen offers the same choices.
A new list starts private. Give it a name of up to 60 characters and choose
stores if useful. Share later from the list menu. When joining, review the
list and confirm. If approval is required, you can start a private list
while waiting.

**Internal OB-W v4 only.** Hold public copy. On a clean internal build with
`onboarding-ob-w`, choose dinner or groceries, select stores and who shops,
then move an item on the preview. Decline preference storage, continue free
and reopen the app. Check the same store assignment and the sign-in prompts
on the device list and More. Confirm the default start with the flag off.
Widget checks on 1 January 2027 used base `a782bc3a` with the OB-W changes.
See `docs/OB_W_V4.md` for the store and simulator checks still required.

**Internal pilot.** With `onboarding-heard-about` enabled and a yes to the current usage data notice,
continue with a private list. Choose where you first heard about Snacklist or
tap **Skip**. Go back from account creation and continue again. The question
appears only once per draft. Joining by code or link bypasses it.
An earlier yes requires a new decision. Withdrawing consent closes the question
without sending an answer or Skip. A signed-out install previously linked to
an account bypasses the question.
Verified in Flutter tests on 1 January 2027 against `eb398134` with HA2 changes.

Check that a nonempty signed-out draft stays private even when the account
already shares a list. Interrupt setup and retry. Each saved item should
appear once on the intended list.

Resume the app twice while setup is checking membership. Confirm that the
private list opens once the latest check succeeds. Sign out during setup
in a separate run and check that a late response leaves you signed out.

Last verified on 29 December 2026 at local commit `edd81fbf` in Flutter tests and the local web build.

## Driving it with Playwright

Use a fresh account on the isolated local stack. Run
`scripts/verify.sh --only e2e -- tests/independent-lists.spec.ts` for
list setup and two-device sharing. Check approvals and claims with
`tests/club.spec.ts`. Check switching and capture with
`tests/list-memberships.spec.ts`. For an upgrade with queued writes,
follow [the mixed-version proof](../../../../docs/INDEPENDENT_LISTS.md).
