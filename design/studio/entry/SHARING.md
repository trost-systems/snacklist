# Market · sharing a list

**Approved for the draft, 20 December 2026.** Peter wants help with a cabin trip. Can he invite Lea without switching away from Groceries? Can she see what she’s agreeing to? Where will toothpaste go when she asks for it later?

## Try the handoff

Open `design/studio/out/market-sharing.html` after rebuilding. Use the controls on the phone or the buttons beside it. Each step waits for you. The opening screen is the picker. **See where Lists opens** takes you back to the shopping list.

1. Choose **⋯** beside Cabin trip. Check who has access and choose **Invite**. Lea is available because she and Peter already share Groceries. Cancel once. Then confirm and look for the way to withdraw a pending invitation.
2. Switch to Lea’s phone. Find out who invited her. Decline once and try again. Join Cabin trip and check both lists. Lea’s device keeps her colours. The check marks the list she opened. The separate Voice default stays on Groceries.
3. Go back to Invite. For a shopper Peter has never shared with, choose **Create link and code**. Try copying the code and revoking the invitation. A link can be forwarded. When the recipient matters, use the named invitation or enable approval for a link.

The guided paths use [real Flutter frames and measured targets](../../../app/test/household/market_sharing_test.dart). This local walkthrough sends nothing and leaves the clipboard alone. The code and QR are fixtures. The compact edition pairs Pickle light with Berry dark. The full edition lets each shopper try any palette and brightness. It also includes a silent replay, a household comparison and large German text. Optional signed-in captures show a separate trip with Mia and Noah and a failed lookup on each phone.

## Reuse the pattern

| Decision | Treatment | Implementation |
| --- | --- | --- |
| Open, manage or reorder | Tapping a name opens the list. The separate menu manages that list without selecting it. Keep the existing drag gesture for sorting. Distinguish same-name lists by audience or short ID. | [List picker](../../../app/lib/household/household_switcher.dart) and [sheet](../../../app/lib/household/switcher_sheet.dart) |
| Keep shopping | Keep sharing out of the daily toolbar. For a pending invitation, show **Invite waiting** above the name. If that space already identifies a list, use an envelope and an accessible hint. Keep the sender and destination inside Lists. | [Title button](../../../app/lib/list/list_switcher_button.dart) |
| Move between pages | Keep the Suggestions chevron at the first level. Deeper pages have Back and Close. Keep one header above the scroll area. Show one page at a time and ease the height from its visible position as data arrives. Respect reduced motion. | [SharingHeader](../../../app/lib/household/sharing_sheet.dart), [MarketSheetBody](../../../app/lib/design/market_sheet_body.dart) |
| Show access | Start with Members. Place Invite beside it when permitted. Stack at large type. Keep the voice destination, settings and destructive actions separate. Explain sharing scope before asking for a decision. | [List details](../../../app/lib/household/switcher_household.dart), [menu primitives](../../../app/lib/design/market_menu.dart) |
| Invite a known shopper | Prefer the person by name. Keep one raised primary action. Confirm both list and name. **Invited** means the recipient still has a choice. On the other phone, show the sender, destination, Join and Decline. | [Contacts and offers](../../../app/lib/household/list_contacts.dart), [MarketConfirm](../../../app/lib/design/market_confirm.dart) |
| Share another way | Repeat the destination near the code. Keep the QR, code, expiry and actions together. Let a user retry failed reads for names, offers and codes without repeating a write. | [Invite page](../../../app/lib/household/invite_sheet.dart), [ticket](../../../app/lib/household/invite_share.dart), [MarketRetryLine](../../../app/lib/design/market_menu.dart) |

Use Widgetbook → Studio → Market → a palette → **Listen teilen · de** or **en** to check the components in isolation. Change the text size and available width. Use the running app for routing, permissions, the native share sheet and synchronization.

## Scope and proof

- The [Market preview](../../../.cursor/skills/verify-snacklist/features/quick-add.md#market-preview) changes the presentation. [Independent lists](../../../docs/INDEPENDENT_LISTS.md) have a separate pilot. The preview never converts an account, changes the role rules or moves a voice default. Keep both rollouts off for production.
- Independent lists start private. Owners and admins can invite. A direct offer expires in seven days and requires acceptance. A link, code and QR represent one single-use invitation valid for seven days. The recipient gets access to the selected list, including its history, usual items, quantities, store order and any photos. This work adds no photo storage.
- A household can still include several lists. Tell the shopper that a household invitation shares all of them. Preserve the existing group link, capabilities and approval rules. In a mixed account, describe the actual scope of the selected destination.
- In a [local verification run](../../../.cursor/skills/verify-snacklist/features/household-invites.md#market-sharing-preview), keep two shoppers signed in, a separate private list each and a third person without an invitation. Verify cancel, withdraw, decline, accept and return. Check membership and default separately. Never publish a redeemable link, QR or code.
- Before enabling the preview, test naming, long translations, drag and focus order, VoiceOver, TalkBack, the native share sheet and deep links on installed builds. Ask someone to invite a friend to a second list while keeping their first one open. Then ask which groceries the friend can see.

## Rebuild and verify

Use the [Quick Add prerequisites](FIELD.md#rebuild-and-verify) and the project’s pinned Flutter SDK. Start with a fresh output directory.

```sh
set -eu
export SCREENSHOT_DIR="$PWD/design/studio/out/sharing-frames"
export MARKET_FILM=sharing-pickle-light
export MARKET_GUEST_FILM=sharing-berry-dark
mkdir -p "$SCREENSHOT_DIR"
(
  cd app
  ../.fvm/flutter_sdk/bin/flutter test --no-pub -j 1 --reporter expanded \
    --update-goldens --dart-define=APP_URL=https://snacklist.invalid \
    test/household/market_sharing_test.dart
)
node design/studio/entry/sharing.mjs "$SCREENSHOT_DIR"
node design/studio/entry/sharing-check.cjs
```

The [builder](sharing.mjs) exports two self-contained HTML files and a silent 30 fps movie. The [checker](sharing-check.cjs) exercises 26 compact and 104 full scene and colour combinations in Chromium, WebKit and Firefox, including touch, keyboard and nine viewport widths. To add the optional signed-in phone comparison, place eight reviewed, fictional-only PNGs in the frame directory before running the builder. Use the prefix `sharing-web-` with `lists`, `invite`, `waiting`, `offer`, `declined`, `arrived`, `joined` and `return`. The optional interrupted reads use `sharing-web-partners.png` and `sharing-web-incoming.png`. Leave these out for a normal rebuild. Keep the generated files local.
