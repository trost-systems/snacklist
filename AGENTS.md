# Snacklist

Use [the current business guide](docs/FOCUS.md) for priorities and tradeoffs.
See the [spec](docs/SPEC.md) and [decision log](docs/DECISIONS.md) for intent.
Existing permissions and release rules apply.

## Conventions

- Prove feature changes with `verify-family-groceries` (`scripts/fg help`).
  Update its feature recipe in the same PR. For user-facing changes also
  update the corresponding file and `FEATURES-FOR-WRITERS.md` section in
  `.cursor/skills/verify-snacklist/features/`, including verification date
  and commit. See `docs/FEATURE_MAP.md`.
- Use `snacklist-ui-craft` for screens, goldens, demos and homepage scenes,
  and `snacklist-brand-assets` for marks, cues and the animated close.
  In-app audio remains a separate product decision.
- Run `scripts/verify.sh` before pushing. Without local Docker or to spare
  the Mac runner, use `scripts/ci-e2e.sh` for remote e2e and database checks.
- Fix findings in code. Narrow TypeScript values instead of asserting.
  Limit exceptions to a single finding on the next line. Scope workflow
  exceptions to the specific secrets or actions and explain why.
- This repo is public. Never commit secrets. Only the project URL and
  publishable key may appear in code.
- Gate authentication only in `authRedirect`. End autofill contexts before
  the next screen accepts input.
- Keep one list per independent storage partition. Give household-owned
  tables a `household_id` and enforce membership with RLS.
  Test new household data across households
  in `supabase/tests/rls.test.sql` and new list data across two independent
  lists in `supabase/tests/independent_lists.test.sql`. Keep migrations
  compatible with installed mobile builds.
- Model new item mutations as idempotent `ItemOp` variants. Apply them
  optimistically and retry until acknowledged. Handle classification,
  spelling variants, synonyms and typos in `public.classify_item` for all clients.
- For controls without a loading state, show the change immediately,
  revert on failure and explain with a snackbar. Test both states in a
  widget test. Only use a spinner where the control already has one.
- Product links on `app.snacklist.app` and `snacklist.app` should open the installed app
  with browser fallback. Keep the router aligned with `appLinks`
  (`docs/DEEP_LINKS.md`). Never claim browser-only paths for web sign-in
  redemption, OAuth, login, welcome, consent or legal pages.
- Never send list text, names or free text to analytics. Test new events
  and properties. Initialize PostHog only after consent with the allow-list
  in `beforeSend`. Only `PushRegistration` may trigger Firebase setup,
  installation deletion or notification permission requests.
- Configure RevenueCat lazily with the session user ID. Send only that ID
  and the purchase. Fetch store prices only once Premium opens. Keep
  review prompts behind `ReviewPrompt` gates. Buttons open the listing.
- Verify brand integrations for ordinary users on publication day and
  follow BN-1 wording (`docs/store/BRAND_LIVE.md`).
- In web tests locate actionable snackbars with `actionSnackBar`.
  The screen reader announcement found by `getByText` disappears.

## Review and landing

- Follow `docs/RELEASE_AUTOMATION.md` and `docs/DEPLOY.md`. Require owner
  authorization and live store checks before moving `release`. Keep the
  store and staged web candidates matched and deploy verified artifacts only.
- Write changelog entries in users' words. Use `none` for invisible changes.
- `main` requires `ci-ok` and `Snacklist release authorization`. Reserve a
  session only for work Peter initiated directly. External contributions
  and feedback require owner review. When asking Peter to review a PR, link
  directly to `https://snacklist-release-guard.vercel.app/#pr-<number>-<head>`
  with the current 40-character PR head SHA. Label the link with the PR
  number and short SHA. Use a separate link for each stack layer.
  The guard can merge an approved SHA as soon as CI passes. On the paired
  Mac, when work remains after merge, run
  `scripts/release/after-merge.sh register <PR>` in the originating T3 checkout
  after linking and pushing the final head, before the normal PR watch.
  Repeat per layer on its branch and after a restack or new push. If you
  finish or stop the follow-up yourself, run
  `scripts/release/after-merge.sh cancel <PR>`. A receipt is a status update.
  Verify the merged SHA and existing permissions before continuing.
  After an automatic merge changing `site/content/legal/*.md`,
  run `scripts/hold-flip-draft.sh <merged-PR-number>` for the legal follow-up.
  For dependent work use a [native GitHub stack](docs/CI.md#native-github-stacks)
  on `main`. Start with `scripts/stack-pr.sh create <bottom-branch>`, add a
  branch per layer and submit drafts with `scripts/stack-pr.sh submit`.
  Reserve and review each layer separately. Use `scripts/push-pr.sh` within
  a layer and `scripts/stack-pr.sh rebase` after a trunk move or partial
  merge. Never rebase an upper layer directly onto main. A manual
  `scripts/merge-pr.sh --wait <n>` includes every still-open lower PR.
  For a manual landing of an authorized single PR:
  1. Push the branch once (`git push -u origin HEAD`) and `gh pr create --draft`.
     Draft pushes skip CI. Marking the PR ready starts it on the final commit.
  2. From then on push only with `scripts/push-pr.sh`, fix rounds included.
  3. Under the merge lock, use `scripts/merge-pr.sh --wait <n>`.
     Wait for `ci-ok` on that SHA and respect `do-not-merge`. For iOS jobs
     set `MERGE_WAIT_MINUTES=70`.
     If main moves, rerun `scripts/push-pr.sh` before retrying the merge.
     Use the scripts to preserve noreply authorship and required trailers.
- Append to the logs in `.gitattributes` under a new `##` heading. Resolve
  edits to existing entries and duplicate entries by hand.
