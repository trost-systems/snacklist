# Lists and claims

Use the list title to switch between private and shared lists, create a
list or join one. Each list has a separate menu for members, sharing,
renaming and leaving. A change to the open list does not redirect Siri,
Alexa or assistant input. After removal of the default, choose another
destination before adding by voice.

Open an active item on a shared list and claim it with an optional quantity.
Check the other member sees the claim. Withdraw it or check off the item and
confirm the claim clears. Verify that a second private list stays separate
across a reload.

Last verified on 27 December 2026 in local Flutter tests based on `33d0999d` with the list-only changes.

**Internal Market first list preview.** A new [private list](onboarding.md#market-first-list-preview) can start with one item, a typed quantity or no items. The name and stores are optional before sign-up. On an empty signed-in list a single suggested item opens compact details. If the list changes during a press, cancel that add. Last verified on 20 December 2026 at local commit `3040b025` with Flutter tests and local phone browser emulation.

**Market picker and list details.** Tap a row to open the list or its separate menu to manage it without switching. Verify the second action with Tab and Enter as well. A check identifies the selected list. „Standard für Spracheingaben“ / “Voice default” identifies the separate destination for an unnamed voice request. Drag to reorder, leaving both unchanged. Check that a member can choose a default but cannot invite to an independent list. On [joining a second list](household-invites.md#market-sharing-preview), keep the picker stable until it closes. Confirm that the trip opens and Groceries is still the default. Last verified 20 December 2026 at local commit `d610cb55` with Flutter tests and two signed-in web sessions.

**Market with independent lists.** In the [Market preview](quick-add.md#market-preview), two independently shared lists with the same title show their distinguishing text above the list name. Check “Only you”, “2 people” and the existing short identifier when both counts match. A unique name needs no qualifier. The switcher keeps the full accessible title and “Switch list” hint. Neither flag enables the other. Last verified on 20 December 2026 at local commit `b0a1a1ce` in the 320 px Flutter fixture, including double-size text and offline status.

> **Independent lists pilot, off by default.** „Liste wechseln“ / “Switch list” shows all your lists together. „Nur du“ / “Only you” marks a private one. A shared one shows a head count. The menu beside a list opens its members, sharing options and voice setting. Opening a list leaves the voice default alone. Claiming an item still belongs to that list.
>
> **Last verified for the pilot.** 19 December 2026, code version 74f0b85f, switcher tests and two web sessions. The existing experience is described below.

A household can keep several lists (job 169b K): „Wocheneinkauf“ next to „Baumarkt“, a club's „Vereinsheim“ next to „Sommerfest“. Stores, their order, the categories underneath (users do not see them since `hide-categories` went full) and the classifier stay the household's; each item is on one list. Members say what they bring with „Ich bringe das“ / "I'll bring it" (job 169b L), and the row shows who brings what. Users switch, create, rename, delete and reorder lists in the switcher's sheet ([list-declutter](./list-declutter.md)); there are no list tabs and More has no household row.

## Driving it with Playwright

Use a fresh account on the isolated local stack. Run
`scripts/verify.sh --only e2e -- tests/independent-lists.spec.ts` for
list setup and two-device sharing. Check approvals and claims with
`tests/club.spec.ts`. Check switching and capture with
`tests/list-memberships.spec.ts`. For an upgrade with queued writes,
follow [the mixed-version proof](../../../../docs/INDEPENDENT_LISTS.md).
