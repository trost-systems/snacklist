# Last drop · Landing link previews

**Private design draft.** These pictures illustrate adding oil while cooking. They make no claim that the app detects an empty bottle. No site or store uses these files as part of this build.

- Use `last-drop-en.png` for `/en` and `last-drop-de.png` for `/de`. Both are 1200 × 630 opaque PNGs. Match each to its alt text and SHA-256 in `preview.json`.
- Open `Crops.png` at 100%. The original appears at 358 px wide. The other views simulate centred crops of the same pixels. Check the apple, question, action and oil drop at 112 px. The pan and bottle intentionally extend beyond the edges. Actual clients may crop differently.

## For a future site integration

After approval, put just the two PNGs under `site/public/media/`. Use the reviewed revision in the deployed filenames to distinguish cached copies. Build the absolute URL from `site/config.json`’s `siteUrl` and the matching public path. No URL is reserved by this study.

In `site/build.mjs`, keep the existing title, description, canonical URL, locale and language alternates. Limit the new tags to the two landing routes. Use one image per locale. Escape all attribute values.

| Head field | Value |
| --- | --- |
| `og:image` and `twitter:image` | Same absolute HTTPS image URL |
| `og:image:alt` and `twitter:image:alt` | Matching `alt` in `preview.json` |
| `og:image:type`, `og:image:width`, `og:image:height` | `image/png`, `1200`, `630` |
| `twitter:card` | `summary_large_image` on those pages |

Use `property` for Open Graph and `name` for Twitter fields. In `site/test/landing.test.mjs`, check both localised heads and resolve the image paths to actual files in the local build. Keep the existing summary checks for other routes in `site/test/html.test.mjs`. Recheck current platform previews before distribution.

## Rebuild privately

Use Node 24, the locked `e2e` Playwright install with Chromium, zip and unzip. Run from the repository root.

```sh
node design/studio/web/preview/build.mjs
node design/studio/web/preview/build.mjs --check
```

The first command writes `design/studio/out/preview/` and `design/studio/out/Snacklist-Link-Preview.zip`. The second renders in memory and checks every byte against both outputs. Use the same host and browser version. The build reuses the compact Sprig lockup, Berry paper and cover, the original `design/studio/campaign/last-drop.svg`, the landing intro and illustration description in `design/studio/web/landing/messages.mjs`, and the short action from `design/studio/campaign/film/build.mjs`. Bricolage Grotesque and Inter come from `site/public/fonts/`. Their notices are in `FONT-LICENCES.txt`.
