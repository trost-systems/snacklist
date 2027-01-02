# Getting started

**Internal OB-R2 pilot (off).** Choose Get started. Type or paste groceries and check that Continue stays above the keyboard. You can also continue with the field empty. Try all three household options, including Just me. Share a live list, preview plain text, join with a code or decide later. After setup, leave Premium, decline answer use and skip the optional reminder. Add and check an item, then restart. Text sharing needs no sign-in. Live sharing, joining, a second device and purchasing offer account creation or sign-in. Import creates a private list and retries with the original IDs. Last verified in Flutter tests on 2 January 2027 against `010e6de3`.

**Unreleased · paid-live-sharing (off).** Check the first-trip invitation detail and saved-list reminder in German and English. Keep the free wording for older accounts and during pending or failed reads. Only accounts created at or after switch-on see the Premium requirement for inviting. Saving a private list and joining remain free. Last verified in Flutter tests on 2 January 2027 against `f1483270`.

**Market.** Turn on Reduce Motion during a guided step. The progress bar immediately shows the current step. Turn it off again and progress should animate normally. This applies to the existing start flow independently of the first-trip experiment. Last verified locally on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`).

Choose **Get started**, then **New list** or **Join with a code**. On a
signed-in account without lists the welcome screen offers the same choices.
A new list starts private. Give it a name of up to 60 characters and choose
stores if useful. Share later from the list menu. When joining, review the
list and confirm. If approval is required, you can start a private list
while waiting.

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

Last verified on 27 December 2026 in local Flutter tests based on `33d0999d` with the list-only changes.

## Market first list preview

**Leave setup.** The X „Einrichtung verlassen“ / "Leave setup" opens a Market decision: stay, sign in or sign out, and discard. Soft still uses the old dialog. Last verified in Flutter tests on 23 December 2026 with `market_entry_test.dart`.



**When adding several stores.** With `open-store-app`, pick Lidl and REWE on a phone set to Germany. Continue and choose only the first app. Both stores must remain, in order, and only Lidl should have a shortcut. Compare **Skip for now**, which keeps both stores without apps, and **Skip** at the store selection itself, which keeps none. Back should keep the draft. Reopen private list settings to rename the list and check that an unchanged set of stores does not prompt again. Last verified 21 December 2026 on local commit `aff33fe8` with `stores_linked_test.dart` and `market_first_test.dart`.

**Setup recovery.** On a disposable stack, hold the first `my_shopping_lists` response after `create_independent_list`. Trigger a second read by resuming the app. Release the first response, resume again and release the other responses in order. Setup should wait for the newest response, then open the original private list with each draft item saved once. Reload and verify the items. Sign out during the wait in a separate run. A late reply must leave you signed out. If membership is still missing, retry must reuse the original request and item IDs. Check with `market-first-trip` on and off. Last verified on 29 December 2026 at local commit `edd81fbf` in Chromium with five overlapping list responses and in Flutter tests for sign-out and retry.

Use a normal release build with [independent lists](../../../../docs/INDEPENDENT_LISTS.md) and disposable local data. Start signed out with no draft. In this example the guided start and code-entry route are enabled. Keep the existing feature switches, consent gate and sign-in options intact.

1. On a fresh device choose **Los geht's** / **Get started**. Check both choices on the usage question in separate runs. Each leads to **Deine erste Liste** / **Your first list**. **Ich habe schon ein Konto** / **I already have an account** takes the direct sign-in route.
2. Tap **Olivenöl** / **Olive oil** once. Check its local-only label and the count. In the full-height suggestions enter “3 Äpfel” or “2 bananas” with `typeInto`, tap the first result and confirm a second row. Try an existing name with different case. No duplicate appears. Remove a draft choice with the cross beside it.
3. Open **Name und Läden** / **Name and stores**. Compare Cancel with Done. A blank name stays in the form. Choose an available store or add a custom store. Reload before continuing. Verify the items, quantities, name and store. Sign up through the local service. On the server check one list, the saved store and the original items with the expected amounts. Check that a second setup attempt does not duplicate rows.
4. Choose **Mit Code beitreten** / **Join with a code** while a private draft has changes. Use an eight-character code from a second test user. Confirm the sender, list and audience. Cancel the discard warning. Go back, reload and verify that the draft survived. Repeat and discard. Expect the account choice and unchanged items on the host’s list. A pristine draft needs no discard prompt. Never share real invite credentials in evidence.
5. On a second device start empty. See [the fresh list](quick-add.md#market-preview) after sign-up. Confirm the new prompt differs from [the last tick](tick-and-undo.md). Also try losing connectivity at setup. If the private-list pilot becomes unavailable, the draft stays local for retry. Do not enable a shared or production switch for this test.
6. Verify that late flags preserve the typed email, long translations remain readable, the legal links can be reached with large text and the short landscape layout shows Get started.

[Study, captures and reproduction commands](../../../../design/studio/entry/FIRST.md). Last verified for the preview on 20 December 2026 at local commit `3040b025` with Flutter tests and local web builds in Chromium and WebKit phone emulation. Native provider sheets and physical assistive technologies still need device review.

On older builds, a setup that still offers **Skip** and the store hint directs the shopper to **Liste → Läden** / **List → Stores**. With category editing or the usual design, the hint keeps **Anpassen** / **Edit**. With `open-store-app` the hint is absent. Last verified on 21 December 2026 at 23d45e46 in `stores_linked_test.dart`.

## Market first trip preview

**Internal and off.** Use the [first list setup](#market-first-list-preview), plus `market-first-trip`. Use a new disposable account for each path. The local server must allow independent lists. Leave remote feature flags and sales switches alone.

1. Choose **Olive oil** before sign-up. Finish setup and verify that the real saved item is visible above **What would help next?**. Tap **Just the list, thanks** or the close icon. Add another item as usual and reload. The prompt stays gone. Repeat with **Invite someone** and check the access sheet names the new list.
2. On another fresh list with oil, try **Plan dinner with AI → Tomato pasta**. Oil is on the list. Mark spaghetti and salt as already at home. Expect one proposed addition, tomatoes. Until confirmation only oil should be saved. Go back, check tomatoes too, then return to the list with no new rows and no offer.
3. Repeat with the tomatoes missing. Tap **Add 1 item to my list** and take the free exit. Reload and verify two items on the original list. Repeat in German with **Olivenöl** and **Spaghetti mit Tomaten**. Verify that **Liste so lassen** leaves only the oil.
4. Save **Toothpaste** on a fresh list. Compare the speaker and phone examples. Open the corresponding setup guide or go straight back. No permission prompt or extra grocery. Unrecognized items get a generic example. A shopper arriving by invitation still joins directly.
5. On a simulated supported store use the [Premium checks](premium.md#market-first-trip-preview). With the preview switch off, repeat the ordinary first list and its existing offer checks. Verify that an account or list switch during a preview cancels it.
6. Confirm a matching purchase on the guided offer. Check [assistant setup](premium.md#market-first-trip-preview) and return with Back. Verify that the confirmed groceries remain. Do not send the example meal or create an assistant connection automatically. Last verified on 21 December 2026 at local commit `4046463e` using simulated purchases.

[Review and commands](../../../../design/studio/entry/TRIP.md). Last verified on 20 December 2026 at local commit `66799e09` with Flutter tests and mobile browser emulation against an isolated local database.

**Household invitation after setup.** With a local test household and no system share sheet, choose „Code kopieren“ / “Copy code” and deny the clipboard request. Check that the [invitation](household-invites.md) stays available, the app offers another try and the failed copy does not count as an invitation handed out. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter with a simulated clipboard.

## Driving it with Playwright

Use a fresh account on the isolated local stack. Run
`scripts/verify.sh --only e2e -- tests/independent-lists.spec.ts` for
list setup and two-device sharing. Check approvals and claims with
`tests/club.spec.ts`. Check switching and capture with
`tests/list-memberships.spec.ts`. For an upgrade with queued writes,
follow [the mixed-version proof](../../../../docs/INDEPENDENT_LISTS.md).
