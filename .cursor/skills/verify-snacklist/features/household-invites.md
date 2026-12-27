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

**Market pilot.** Use a local build with the five Market flags for the browser invite fallback. Check loading, an expired or full invitation, a valid code and a retry at 320 px with 200% text. Use keyboard focus, light and dark modes and reduced motion. In the app, check a join approval, a decline and removal from the open list. The notices retain the chosen colour and remain readable after navigation. Last verified locally on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`).

**Market preview.** Accept a single-use invitation. Check the destination and who joined, with no QR code or copy controls remaining. Cancel revocation of an older group link, then confirm it. Check the message says existing list members retain access. Also cancel a pending request from the switcher.

An invitation that needs approval keeps the selected appearance while the guest waits. Check the return path after approval. On an independent list the wait uses the Market mark, and a previous unlock says the list has it. Last verified in Flutter tests on 23 December 2026 with `market_entry_test.dart`.

**Market preview.** A web build with all five Market flags serves `/join/<code>` in Pickle: paper, rounded mint **Im Browser beitreten** / **Join in the browser**, and no hex caps or sticker edge. Soft hex remains when Market is off. On an independent list the invite hint names the list. Last verified on 23 December 2026 on the local Market web build.

**Market preview.** Use a long list name in the sharing sheet at 200% text. Check the full title on the first and nested screens. If the title needs scrolling, read its end by keyboard. Tab past it to the next control and check Back and Close separately. Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

## Market sharing preview

**Lists.** Open Lists with two independent memberships. Confirm that each list has a menu, only one has the Voice default label and no household selector appears. Use the menu on the other list to change the default without switching lists.


**Private draft and code.** Try [joining from a new list](onboarding.md#market-first-list-preview) before signing in. The public code preview names the destination before a changed draft can be discarded. Cancel, return and reload. The original items must remain. On a second try select Discard and continue. The shared list must still have its original contents before sign-in. Last verified on 20 December 2026 at local commit `3040b025` with Flutter tests and local phone browser emulation.

Enable [Market](quick-add.md#market-preview). Exercise the [independent-list pilot](../../../../docs/INDEPENDENT_LISTS.md) only with disposable local data. Start with two signed-in shoppers who share Groceries and have their own private lists. Add Cabin trip for the first shopper. Leave Groceries as the voice default. Keep a third account outside the trip.

1. Open Lists from the shopping title. Use **Manage Cabin trip** on the row, then **Einladen** / **Invite** beside Members. Check that the selected groceries have not changed. Confirm the explanation covers past purchases, frequent items, quantities, store order and any photos on this list. Another member without management access sees no Invite control on this list.
2. Choose a uniquely named partner under „Aus deinen anderen Listen“ / “From your other lists”. Confirm both destination and recipient. Cancel first and check that the second shopper has no offer. Send once. „Eingeladen“ / “Invited” means the other shopper can still decline. Check that two identical names and an unchosen name offer no new direct actions.
3. Leave the second shopper’s picker closed. Confirm „Einladung“ / “Invite waiting” on their current list button without the sender or destination. Open Lists to see the sender and Cabin trip. Withdraw on the first phone. The open offer should disappear on the second. Send again and decline. Check that the trip’s items remain private.
4. Choose „Link und Code erstellen“ / “Create link and code” on web. Verify the destination, expiry, QR and code. Revoke without distributing the link. Treat all three forms as the same single-use invitation. The system share sheet on an installed build needs its own device check.
5. Invite by name again. Accept with „Liste beitreten“ / “Join list”. Confirm the trip opens, the cue clears, Groceries remains the default, each private list stays private and the third account still has no offer or access. Verify with each shopper’s own session. Check `my_list_offers`, `my_shopping_lists` and direct item reads.
6. When the [First steps](tips.md) card appears on arrival, check that it names the actual scope of the invitation.
7. In the [widget fixture](../../../../app/test/household/market_sharing_test.dart), interrupt the lookup for an incoming offer, partner names and one-time codes in turn. Retry each read. Confirm zero extra sends, accepts or creations. Remove manager access with the confirmation open. For a household containing two lists, verify the sharing warning covers both lists. A mixed account should show the selected destination’s real scope.

Last verified 20 December 2026 on local commit `d610cb55` in Flutter tests. The signed-in path used release web builds on Chromium Pixel 7 and WebKit iPhone 15 emulation with an isolated local stack. See the [walkthrough](../../../../design/studio/entry/SHARING.md).

**Market phone web preview.** With [Market](quick-add.md#market-preview) and the existing mobile web prompt enabled, use a fresh signed-in phone profile. The compact “Open in app” or „In App öffnen“ action and the close icon each have a separate target at least 48 px high. Close it and check that the list moves up without leaving the browser. The destination, platform checks and dismissal rules are unchanged. Last verified on 20 December 2026 at local commit `b0a1a1ce` in Flutter tests and on emulated Pixel 7 and iPhone 15 browsers.

> **Independent lists pilot, off by default.** „Liste teilen“ / “Share list” tells you that the person can edit this list and see past purchases, quantities, frequent items, store order and any photos on it. Photo capture is a separate project. Owners and admins can make a single-use link, code or QR valid for seven days, or invite someone they already shop with by name. No public people search. A recipient can decline. „Liste verlassen“ / “Leave list” keeps the list for others. Only the last member sees „Liste löschen“ / “Delete list”. The new invitation button waits for open codes to load. A removal notice or old join decision keeps the original title if the list is renamed later.
>
> **Last verified for the pilot.** 19 December 2026, code version 74f0b85f, two shoppers in the web app, role and membership database tests. The existing experience is described below.

One household shares one list, and a person can be in several households (job 169b; up to 20, Free and Premium alike: creating or joining a 21st, also by a join request, is refused with „Du bist schon in 20 Haushalten. Verlasse einen, bevor du einen neuen anlegst oder beitrittst.“, `household-cap`). The household's name is in the switcher top left of the list („Familie Brandt / Einkaufsliste“), and appears on the join screen, in the account deletion dialog and on the AI-assistant consent page (there the default household). Any member invites one person with an 8-character code and a link (valid 7 days, usable once), shares or copies them, and can revoke open invites; the owner and admins also make a group link (30 days, up to 50 people, QR code) and see who joined with it (job 169b W2). A person joins by typing the code or opening the link; joining adds the household and keeps the others. Right after the guided start sets up a household, its invite step makes as many invites as the user likes and marks each one live as soon as someone joins with it. The household's page in the switcher sheet (a tap on the list's switcher; list-declutter `ld-sheet`) renames it, opens its members with their roles (the owner and admins remove members, the owner names admins), opens „Einladen“, and leaves it; the default for Siri, Alexa & KI is one row of the sheet. More has no household row and no „Leute einladen“; the older pages `/more/household` and `/more/invites` still open by link. An invite link signs in, asks the usage question and the name, and joins with no further tap.

**Copy link or code.** Deny clipboard access on a local invitation and choose „Code kopieren“ / “Copy code”. Expect „Kopieren fehlgeschlagen. Versuch es erneut.“ / “Couldn’t copy. Try again.” Keep the same invitation open for another attempt. „Code kopiert“ / “Code copied” and „Link kopiert“ / “Link copied” follow successful copies only. A refusal does not count as sharing. Last verified on 21 December 2026 at local commit `fc0e2722` in the Flutter invite test with clipboard refusal and by reading the shared link handler.

## Driving it with Playwright

Use a fresh account on the isolated local stack. Run
`scripts/verify.sh --only e2e -- tests/independent-lists.spec.ts` for
list setup and two-device sharing. Check approvals and claims with
`tests/club.spec.ts`. Check switching and capture with
`tests/list-memberships.spec.ts`. For an upgrade with queued writes,
follow [the mixed-version proof](../../../../docs/INDEPENDENT_LISTS.md).
