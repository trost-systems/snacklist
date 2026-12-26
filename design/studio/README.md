# Snacklist design studio

**Working direction** · Remember something, add it where you are, get on with your day. The working visual direction is Pop with the Market layout. Its saturated shop signs, characters and asymmetric corners can vary by theme. The production mark and [approved motion and sound](../brand/README.md) remain available for current work.

## Start here

For the selected artwork and working controls, use [Market 01](../brand/market/README.md) and its [offline guide](../brand/market/index.html). The kit works directly from the repository. Use the studio for app implementation, product art, campaign production and comparisons.

Start with the [release map](READINESS.md) for what the branch changes with Market on and off. The [design system](SYSTEM.md) records the current decisions. Try [three everyday choices](everyday/README.md) in `out/market-everyday.html` and [support and privacy](everyday/README.md#support-and-privacy) in `out/market-support.html`. Use [Widgetbook](../../app/widgetbook/README.md) to exercise the underlying Flutter controls.

For private design and growth work, build the [selected kit](review/README.md) with `bash design/studio/review/make.sh --versioned`. Open `out/sprig.html` or use the printed revision of the Sprig ZIP for the selected lettering, Whole list themes, Colour controls and Last drop campaign. Keep previous deliveries intact. The [designer handoff](handoff/README.md) joins the checked identity, fonts and product art with the other surface kits and matching film cuts.

The two-leaf apple pairs with the Sprig wordmark. Its Orchard close uses green, gold and ink. The new review is silent. The sound for the new close remains open. See [the writing guide](review/VOICE.md) for the household moment, campaign examples and what to test with shoppers.

[Find a product drawing](products/README.md) by its German or English name in `out/market-illustrations.html`. Try it at 32 px with names hidden. Run `node design/studio/products/deliver.mjs --versioned` for the current SVG masters and transparent PNGs. The [coverage report](products/MEASUREMENT.md) separates known examples from the 99.9% goal. [Check all the products](products/README.md#every-product-in-a-video-needs-its-own-illustration) before a recording.

[From the last drop to the first list](entry/FIRST.md). Start with a real item before choosing a name or store. Try a code with a private draft, or compare the first empty list and the end of a shopping trip. Includes two silent films.

[Try the first shopping trip in Flutter](entry/TRIP.md). Use oil in tonight’s dinner, check the cupboard, add just tomatoes and decide whether to connect an assistant. Compare voice, inviting someone and just keeping the list. There is a guided review, a short film and a [free-form offline study](entry/journey/README.md).

[What did I share?](entry/assistant/README.md#back-in-snacklist) See a named-list connection beside one that includes future lists. Disconnect only Trip planner, then change the theme on this device. The walkthrough uses captured Flutter screens, a silent film and a separate Widgetbook example.

[Toothpaste before bread](entry/STORES.md) follows a shared shopping trip. Put the chemist first by tapping or dragging its number. Try removing a store and find the oil again. [Add a store](entry/STORES.md#app-shortcut-during-store-creation), choose its app shortcut or skip the step and set it later.

[Connect an assistant after checkout](entry/assistant/README.md). Open the Flutter screens or try the offline example. Choose specific lists, create a private dinner list and see what changes after joining another list.

[Try the selected system in Quick Add](entry/FIELD.md). Use the offline Flutter frames to review the last-drop example in all eight theme and brightness combinations. The preference is personal to the device and gated with the list preview.

[One more squeeze](campaign/squeeze/README.md) takes the same habit into the bathroom. Review a real Quick Add tap in six silent films with matching posters and captions. Compare the edited shot with the unedited Flutter tap.

[Try Last drop on the web](web/landing/README.md). Add the oil as Mia, then check it off as Sam. The [web study kit](web/landing/WEB.md) includes English and German pages plus a working example of the selected controls with local fonts, art and styles.

[The pink one](web/photo/README.md) includes a real Flutter pinch, pan and swipe to dismiss. In the separate offline study, switch to the other shopper and attach a reference inside Details. [What’s in the bag?](web/pantry/README.md) tests recognition on a set of twelve drawings at 32 px. Run `bash design/studio/web/make.sh` to rebuild them.

[Try the item editor](entry/EDITOR.md). Change four bananas to six, leave “Two ripe” for another shopper and compare Cancel with Done. Widgetbook has the same Flutter controls for free input.

[Try recovering a grocery](entry/RECOVERY.md). Put olive oil back right away or after missing Undo. Compare a queued edit with a refused one, the same-name list headers and the smaller mobile web prompt.

[Share a list with another shopper](entry/SHARING.md). Follow Peter and Lea through a named invitation, compare it with a single-use code and see how a household invitation changes the audience.

## Reuse across surfaces

- [Social and paid stills](social/README.md) let you edit both stories, check crops, and export files with matching copy and alt text. Use `out/market-social.html`.
- [Listing](listing/README.md) shows four real shopping moments in two languages, in iPhone and Android layouts. Review the small proof before exporting.
- [Platform](platform/README.md) covers the app icon, small marks and system tints. Confirm the system rendering on devices before replacing a live icon.
- [Website rollout](web/ROLLOUT.md) covers the boundary between the offline studies and the public site.

## Study history

| Study | What to look at |
| --- | --- |
| [Three initial directions](REVIEW.md) | The household moment, illustration and first impression across product and campaign |
| [Market](pop/NOTES.md) | Pickle, Berry, Lemon and Tomato in light and dark, plus alternatives for art density |
| [Shopping together](lists/REVIEW.md) | Separate targets for editing and checking off. Photos, personal themes and per-list invitations are simulations. |
| [Control hierarchy](controls/REVIEW.md) | Only the primary action has depth. Value controls and Cancel stay flat. |
| [Item labels](entry/REVIEW.md) and [mobile variants](entry/MOBILE.md) | Keep a typed choice alongside specific products. Tap once to add. |
| [Current Quick Add](entry/FOCUS.md) | Full-height suggestions with saved matches inside, followed by compact correction controls. Includes a Flutter capture recipe. |
| [Symbol and lettering](identity/README.md) | B, the two-leaf apple, is the working symbol. Compare the lettering at small sizes, in a campaign and across two shared-list themes. |
| [Apple motion](identity/README.md#apple-motion) | Selected 2 · Orchard. Three strokes meet at a fixed check. The sound decision for this close is deferred. |
| [Lettering](lettering/README.md) | Market and Sprig in use, at small sizes, in a single colour and on the same silent close |
| [Colour](colour/README.md) and [typography](type/README.md) | Personal theme scope, status and focus contrast, type roles and larger text |
| [Selection](selection/README.md) | Checkbox, radio and switch with a shared fill rule and separate keyboard focus |
| [Campaign](campaign/README.md) | Two kitchen stories in English and German for the site, LinkedIn, X and a vertical ad |
| [Last drop in motion](campaign/film/README.md) | Ten seconds from an empty bottle to a shared shopping list and back to the pan. Two formats, two languages and the silent Orchard ending. |
| [Design system](SYSTEM.md) | Reusable parts, token inventory and remaining choices |

The browser studies build to the ignored `out/` directory. Open the generated HTML files directly. Each study has its own reproduction instructions. Earlier studies show decisions that have since changed. For the latest add flow start with [Current Quick Add](entry/FOCUS.md).

## Release boundary

The browser studies use local fixtures. Flutter Widgetbook exposes the control comparisons under **Studio → Market**. The app’s themed list and full-height sheet require the opt-in `market-quick-add` flag and its [prerequisites](../../.cursor/skills/verify-snacklist/features/quick-add.md#market-preview).

Review the app diff separately before release. In particular, tapping the name to edit and using the checkbox to mark an item bought affect the regular list as well. A rejected check-off also needs to restore a tappable row in both layouts. The Market flag covers the list theme, entry, editor, notices, signed-in navigation and sharing sheets. Independent lists also require the [separate pilot](../../docs/INDEPENDENT_LISTS.md). No study changes the public website or switches the app icon.
