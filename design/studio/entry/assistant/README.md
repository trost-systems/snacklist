# After checkout · connect an assistant

**Direction A, selected for the internal Market draft on 20 December 2026.** A shopper tried the [dinner example](../TRIP.md) and chose Premium. Once the store result and the shopper’s own matching entitlement agree, offer setup while the original offer is still open. Keep the saved groceries available by Back. Access to a list requires a separate approval.

## Review

- Open `design/studio/out/market-assistant-flutter.html` for captured app screens. **Setup** shows the directory and manual alternatives. **Deutsch** keeps the chosen screen, text size and list permissions while switching language. On a phone, jump to the second screen or back to the controls. Use **One list**, **Two lists** and **All three** with **Create private lists** on and off. These six grants use the same three-list account. Permission pairs use a 358 × 800 phone so both German buttons are visible in full. The two longest reviews scroll on the 358 × 780 phone. Compare **All three** with **All + future**. Both show exactly the same names today. Only the second includes lists the shopper joins later. Return to the earlier tab and check the creation choice stayed put. In **Setup**, compare 358 px with 320 px and 160% text. Both actions should remain visible. The second screen shows the manual connection option before scrolling. The previous step clears before new text fades in. A second tap in the place of **Review access** must never also grant access. Store events are test inputs.
- Open `design/studio/out/market-assistant.html` to try the choices offline in any of the four themes. **First setup** starts after the purchase. **View plans** starts one screen earlier. The two offers are captured Flutter views. The guide, consent, shopping and fictional Example AI client are interactive illustrations. No account, payment, clipboard, message or server request is involved.
- **Several lists** starts at consent. Choose Groceries and Cabin trip, leave **Create private lists** off and review. Use Back to check the choices stayed selected. After allowing, the client asks where to put dinner. Choose Cabin trip and send the example. Mozzarella is already there.
- Try **Join a shared list** outside the example phone. Open **Check access**. Shared dinner should be absent, even if you ticked every individual list. You can still find it in Snacklist.
- Restart with **Create private lists** enabled. Pick Groceries, review and allow. Name a **New private list**. Review the initial groceries and leave out anything already in the cupboard. The list and ingredients arrive together. Undo removes only the groceries. Open the list from chat to rename it. The sample shopper is a member of the shared lists and cannot rename them.
- Restart with **All current and future lists**. Check the warning about later invitations. Join the same dinner list. This time it also appears in the assistant. Disconnect under **More → Integrations & Access**. The groceries stay put.
- For a shorter test, choose **First setup**, try a caprese salad on Groceries and expect just mozzarella and basil. The shopper has salt, and tomatoes and olive oil are already on this list. The proposal and Undo are examples of client behaviour. Snacklist cannot require every external assistant to show the same confirmation.

## In Flutter

The [onboarding offer](../../../../app/lib/shell/onboarding_paywall_page.dart) shares the first-trip gates, including the independent-list requirement. The [setup page](../../../../app/lib/settings/assistant_setup.dart) uses the existing approved directory link when available and offers the configured MCP address for other compatible clients. Opening either instruction grants no access. There is no app-generated assistant chat. No AI text, client name or list choice is added to analytics.

A cancellation, restore, existing unlock or unrelated grant never starts this guide. A late confirmation after leaving the offer does not take the shopper away from their list. They can come back through Integrations & Access. The optional in-list invitation in the **Slow confirmation** exercise remains a design example.

The [authorization page](../../../../app/lib/oauth/list_permission_page.dart) is independent of the guide. It also works in a different browser and with the ordinary appearance. It needs a positive server capability for that account and client. [The integration notes](../../../../docs/MCP.md#independent-list-approval) describe the compatible fallback and test boundary.

| Choice | Lists available now | If a list is added later |
| --- | --- | --- |
| Selected lists only | Exactly those checked | No additional access |
| Selected lists and list creation | Checked lists plus private lists created through this connection | Only lists this assistant creates for the shopper |
| All current and future lists | Every current list | Also personal lists and shared lists the shopper joins |

The first control defaults to choosing lists. With several lists none is preselected. A single unpaused default can be checked in advance. **Create private lists** starts off for named access. Check it to let this connection create private lists and use those too. Leave it off for strictly selected access. Only lists this assistant creates through the connection are added automatically. The heading and plain-language summary repeat the choice before Allow. Consent names the recipient, account, list contents and identity scopes. Access never gives the assistant more rights than the shopper. Earlier approvals do not expand when the feature becomes available.

## Rebuild and verify

Follow the [first trip capture steps](../TRIP.md#rebuild-and-verify) through the Flutter captures. Use the same absolute `frames` directory. From the repository root with the pinned Playwright browsers for `e2e/` installed, run

```sh
(cd app && SCREENSHOT_DIR="$frames" fvm flutter test --no-pub --update-goldens \
  test/onboarding/assistant_setup_test.dart test/oauth/list_permission_page_test.dart)
node design/studio/entry/assistant/export.cjs --check
node design/studio/entry/assistant/native.mjs "$frames"
node design/studio/entry/assistant/make.mjs "$frames"
SL_SHOTS="$(mktemp -d)" node design/studio/entry/assistant/check.cjs --native
```

The builder includes the app’s English and German copy, locally licensed fonts and illustrations. `export.cjs` regenerates the four transparent illustration layers in `app/assets/market`. The two simulation editions run offline in Chromium, WebKit and Firefox with touch, keyboard, rapid presses, reduced motion and nine widths. `--native` also verifies the Flutter gallery. `--compact` on the builder and `--quick` on the checker provide a shorter pass. Output stays under the ignored `design/studio/out/` directory.

## Back in Snacklist

Open `design/studio/out/market-return.html`. Imagine a friend invited you to **Cabin trip**. Can Trip planner see it? Check its access, cancel a disconnect, then try again. Confirm only after the app names the right assistant. Look for Kitchen assistant still connected. From More, try a different colour and switch brightness. Only this device changes.

The walkthrough uses real Flutter stills with measured targets. In the compact edition try Pickle in light mode and Berry in dark mode. The full edition includes all eight starting appearances, a silent 35-second recording and examples in German, at larger type, with keyboard focus, with existing keys and with no connection. It uses sample data. To make different choices, select **Listenzugriff** in the Market section of Widgetbook. The chooser, review, app details and confirmation use Flutter controls and an in-memory grant.

- Put names and reach beside the assistant. A second action opens the disconnect question. Never require toggling access to learn what it does.
- The grant readback supplies names. It does not identify a shared list by ID or supply a reliable headcount. Explain future membership explicitly, and keep people counts for the consent screen that has the membership records. Never identify an owner by matching a name.
- Refresh the app list after setup, on return from an external app and on request. Defer a background tab until it is visible. A stale response must never restore a row that was just removed.
- Say which app was disconnected. If the result is uncertain, keep the controls available. Retry a read independently from the other sections. Never display raw server diagnostics or replay a write as a side effect of retrying a read.
- Keep existing keys and key errors visible. With no keys, tuck creation controls into **Advanced**. Leave the address available when the guided setup is unavailable. Access remains revocable while a subscription is paused.
- Keep the tab bar clear on compact phones. On the 358 × 780 capture the bottom of the bar lands at 754, eight points into the gesture inset. The guide and film use rows 47 through 765 so all labels and the gap below the bar remain visible.

Rebuild the return walkthrough separately from the other examples with an empty capture directory.

```sh
frames="$(mktemp -d)"
(cd app && MARKET_FILM=return-pickle-light SCREENSHOT_DIR="$frames" \
  fvm flutter test --no-pub --update-goldens test/more/market_return_test.dart)
node design/studio/entry/assistant/return.mjs "$frames"
node design/studio/entry/assistant/return-check.cjs
```

Run the offline checks with the Playwright browsers for `e2e/` installed. Use `--compact` on the builder for stills without the film. The full builder needs ImageMagick with AVIF and FFmpeg with libx264.
