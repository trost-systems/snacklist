---
name: snacklist-brand-assets
description: Choose and apply Snacklist marks, lettering, sound effects and motion across the app, site, videos, ads and stills. Covers the Market identity, reusable action cues and Dewdrop outro.
---

# Snacklist brand assets

Aim for **relief with a little smile**. Someone remembers the toothpaste while brushing their teeth. A moment later it is on the right list and they can get on with their day. Show the part that makes this feel easy. Let a sound confirm the visible result and leave room for the reaction.

## Pick the surface

For **Market artwork and controls**, start with [Market 01](../../../design/brand/market/README.md). Copy the complete folder for offline use. The [guide](../../../design/brand/market/index.html) links the logos, avatar, colour and type tokens, fonts and controls. Verify the [pinned files](../../../design/brand/market/SHA256SUMS) with `python3 design/brand/market/check.py` before handoff.

For the **Market redesign**, use the [design system](../../../design/studio/SYSTEM.md) and [campaign review](../../../design/studio/review/README.md). Use the two-leaf apple with **Sprig** lettering. Carry the shopper’s personal theme across the **whole list**. Fill selected controls with **colour** and keep the tick, dot or thumb position legible. Lead the campaign with **Last drop**. Close branded films once with [Dewdrop](references/video.md#dewdrop). Rollout and publication are separate decisions.

For a **private handoff**, use the [versioned design kit](../../../design/studio/handoff/README.md). Select both input revisions explicitly and verify the resulting archive. Preserve the previous ZIPs and their checksums. The [release map](../../../design/studio/READINESS.md) distinguishes working features, private previews and ideas that still need a decision.

For **public product guidance**, show the experience the viewer can actually open. During the TestFlight pilot, keep Market web assets in the held website change. App launcher and splash assets ship with the binary. Release the website when shoppers have public access to Market. Paths in commands start at the repository root.

| Task | Guide | Starting point |
| --- | --- | --- |
| Logo, colors, type, screenshot, store image, email | [Visual identity](references/identity.md) | Reuse the generated mark for the destination and its background. |
| Private channel exports | [Social and paid stills](../../../design/studio/social/README.md), [app listings](../../../design/studio/listing/README.md), [launcher icons](../../../design/studio/platform/README.md), [web rollout](../../../design/studio/web/ROLLOUT.md) | Check crops and wording at the smallest intended size and confirm the depicted feature is available before publishing. |
| Product illustration, item matching, video shot list | [Shopping items](../../../design/studio/products/README.md) | Check the exact names against the catalogue and export the corresponding artwork. |
| Choose or sync an action sound | [Sound cues](references/sound.md) | Match the result. Play one cue for the whole change. |
| Video, ad, social post, animated logo | [Film and motion](references/video.md) | Let the story finish. Use the 2.4 s Dewdrop close once. The MP4s already have sound. |
| Flutter interaction, launch, onboarding | [App](references/app.md) | Start with visual feedback. Treat sound as a separate product choice. |
| Landing page, embedded demo, web animation | [Website](references/website.md) | Keep loops silent. Reserve sound for a deliberate play. |

The [approved masters](../../../design/brand/) and [cue sheet](../../../design/brand/cue-sheet.csv) work offline. Select by action ID, including **09F-F8** for focus, **09T-T10-B** for typing and **17-DW** for the transparent Dewdrop edit only. Reuse these files without regenerating or spending credits. Keep resized, converted and mixed deliverables in the target project, separate from the masters.

For composing or filming product UI, pair this with [snacklist-ui-craft](../../../.claude/skills/snacklist-ui-craft/SKILL.md). For site or app work, keep changes within the requested surface. A film showing a sound or motion does not establish live product behavior.

## Check the result

- **Every product used in a video needs its own illustration.** This includes background rows, suggestions, checked items, dialogue, photos, captions and the cover. Before recording, run `node design/studio/products/check.mjs --file items.txt --out take-art` with one exact product name per line and an unused folder. Missing or misleading art stops the take. Add a dedicated drawing first. Review the actual exported frames with the [film checklist](references/video.md#product-art).

- Watch once muted. The change, important detail or punchline should still read. Check the smallest intended size, including 358 px for compact UI.
- With sound, check the exported result at normal speed. Listen for sync, double hits, speech masking and cut-off tails. Repeat frequent actions several times at phone volume.
- For a handoff, name the selected IDs, where they play, and any deliberate silence or untested behavior. Keep the matching master and cue-sheet entry together when a selection changes.
