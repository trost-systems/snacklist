# Snacklist

Use [the current business guide](docs/FOCUS.md) for priorities and tradeoffs.
See the [spec](docs/SPEC.md) and [decision log](docs/DECISIONS.md) for intent.
Existing permissions and release rules apply.

## Generated files

Full inspection is always allowed whenever needed, including for Legal,
privacy, security, visual or debugging review. Read generated files in full
when review requires it. Review image changes. Avoid unnecessary reads by
starting with headers or targeted searches when they suffice.
Never hand-edit outputs. Edit the source and rerun the generator.
Check `git check-attr linguist-generated -- <path>`. Add exact paths for new
fully generated files to `.gitattributes` and document regeneration here.
Keep mixed files and generators visible. Commands start at the repo root.

- `app/lib/l10n/app_localizations*.dart` comes from `app/l10n/app_*.arb`
  and `app/l10n.yaml`. Run `cd app && flutter gen-l10n`.
- `app/lib/list/catalog/catalog_index.g.dart` comes from the migrated local
  DB. Run `supabase/classifier/client_catalog.sh` after the local reset.
- `node tool/item_icons/build.mjs` uses the icon and classifier TSVs to write
  `item_icons.g.dart`, `site/public/data/item-icons.v1.json` and `classifier-sweep.tsv`.
- From `supabase/retailers/retailers.json`, run `deno run --config scripts/deno.json
  --allow-read --allow-write scripts/retailers.ts` with `--dart` for
  `retailer_registry.g.dart`, `--coverage` for `coverage.md` or `--migration`
  for a new data migration. Some retailer SQL has handwritten sections.
- In `supabase/classifier`, set `target` to the new migration path under
  `../migrations/`. Run `deno run --allow-read --allow-write generate.ts "$target"`
  for dictionary TSVs. Substitute `generate_synonyms.ts` for synonyms or
  `generate_brands.ts` for brands. Never rewrite migrations on main.
- `node design/tokens/build.mjs` turns `snacklist.tokens.json` into `tokens.g.dart`
  and both `tokens.css` files. `node design/studio/type/build.mjs --update-flutter`
  builds `market.g.dart` and `market_type.g.dart` from the palette and type scale.
  Follow the [kit handoff](design/studio/review/README.md) for the Market
  foundations CSS, JSON and contrast CSV. Keep the archive's `SHA256SUMS` with it.
  `node design/widget/build.mjs` exports the Pickle palette to Kotlin and Swift.
- `node design/studio/products/build.mjs` turns drawings and names into
  `product_art.g.dart`, `goods-*.webp`, `products.txt` and `sheets.json`.
  See [product prerequisites](design/studio/products/README.md) for Chromium
  and cwebp. For Market PNGs run Node from `design/studio/` on
  `controls/assets.cjs`, `entry/assistant/export.cjs`, `entry/journey/export.cjs`
  and `entry/last-drop.cjs` with the e2e Playwright install.
- Follow [platform staging](design/studio/platform/STAGE.md) for `design/app-icon/market/`.
  `node design/app-icon/build.mjs` uses it, the art module and tokens for native
  and web icons and splash assets, brand marks, email, Alexa and store icons.
- After `(cd site && npm ci)`, run Node from `site/scripts/` on
  `generate-post-slots.mjs` (store links to `post_slots.dart`),
  `market-assets.mjs` (brand kit to site and MCP CSS and dinner SVG) or
  `copy-needed.mjs` (landing YAML to `site/COPY_NEEDED.md`).
  `(cd emails && npm ci && npm run build)` renders React Email into
  `supabase/templates/*.html` and updates the managed block in Supabase config.
- The [H archive](docs/design/h-satz-final/README.md) was built from
  `sandbox-src` at `7f270d1e`. There, `npm ci && npx vite build` writes
  `sandbox-src/dist/`. Compare it with `h-dist/`. Keep the edited round 2 visible.
  In `docs/design/prices-trip/sandbox`, `npm ci && npm run build` writes
  `../dist/` using site assets (archive revision `7f92cdad`).
  Both icon tables use Flutter's Material
  font. For prices-trip run `python3 scripts/icons.py` there with fontTools
  and Flutter at `~/flutter`. Historical store reports and checksums came from
  `marketing/store-screenshots/compose.mjs` and `marketing/store-assets/collect.sh`.
- Regenerate ast-grep snapshots from rule tests with `scripts/ast-grep.sh test -U`.
- For `supabase/tests/suggest_parity.json`, export
  `SUPABASE_DB_URL` to the migrated local test DB as in `scripts/gates/db.sh`.
  In `supabase/functions` run `FG_DB_TEST=1 SUGGEST_PARITY_WRITE=1 deno test
  --allow-env --allow-net --allow-read --allow-write=../tests/suggest_parity.json
  _shared/suggest_parity_integration_test.ts`.
- From the repo root run `python3 -I tool/hillclimb/hc-backend-perf/gen-fixture.py`
  for the YAML and adds JSON, `python3 tool/hillclimb/hc-suggest-cpu/gen_fixture.py`
  for suggest_fixture TXT or `python3 tool/hillclimb/hc-tests/mutate.py generate`
  for the current mutants TSV. To reproduce the committed backend fixtures
  use the dictionary at `97c6218a`. For `mutants.tsv` use app sources at
  `45a40cbe`. Newer inputs yield different samples.
- Flutter maintains `app/.metadata` during project migrations. Refresh Linux
  plugin files with `(cd app && flutter pub get)`. In each package directory,
  resolve manifests with `flutter pub get`, `npm install`, `deno install`,
  `bundle install` or Xcode for pubspec, npm, Deno, Gemfile and Swift locks.

For the guide index fixture, build the site and retain the three German
guides tested by `model_test.dart` in site order. Leave the hand-extended
Siri fixture alone.

```sh
(cd site && npm ci && npm run build) && node -e '
  const index = require("./site/dist/data/guides/de/index.json")
  const slugs = ["claude", "alexa", "siri-kurzbefehl"]
  index.guides = index.guides.filter(g => slugs.includes(g.slug))
  require("node:assert/strict").deepEqual(index.guides.map(g => g.slug), slugs)
  require("node:fs").writeFileSync("app/test/guides/fixtures/index.json", JSON.stringify(index) + "\n")
'
```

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
