# Market store listings

These are the public files for the German and US English main listings of
Snacklist 1.0.8+1756. Peter approved the exact copy, artwork, App Store
previews and Play icon on 2026-12-28. The filenames retain the generator’s
`.ON-HOLD` suffix so an ordinary folder upload cannot select them.

- Apple gets six screenshots each for iPhone and iPad and one preview per
  language. Both videos use frame 201 at 30 fps. The iOS icon ships in the app.
- Google Play gets six screenshots each for phones, 7-inch and 10-inch
  tablets, a feature graphic and the [Market icon](../../design/brand/market/lettering/symbol/avatar-512.png)
  for each language. The two icon placements use the same file.
- The [16 text fields](../../app/fastlane/metadata/) remain in Fastlane.
  Release notes are reviewed separately in the same Guard card.
  `alt.json` describes the images in Guard. Verify store accessibility
  fields separately where a store offers them.
- Private approvals, comparison pages, captures, account details and logs
  stay outside the repository. The publisher needs no ZIP or access to a Mac.

## Verify or replace a set

Run these commands from the repository root. Gallery generation needs ffmpeg
and writes only to the ignored Guard assets directory.

```sh
ruby app/fastlane/listing_package.rb check
ruby app/fastlane/listing_package.rb gallery
node app/fastlane/metadata/check.mjs
deno run --allow-read scripts/store-brands.ts --publish
scripts/verify.sh --only fastlane
```

For a new listing, start with the [capture and review guide](../../docs/STORE_SCREENSHOTS.md).
Review each final image, preview, poster and text field. Update the [plan](../../ops/release-guard/lib/store-listing.json)
with the exact internal run, attempt, revision, version and build. Run
`ruby app/fastlane/listing_package.rb digest` and include the reviewed digest
in the same PR. It covers the target, slot mappings, sequence, poster,
copy, descriptions and original media. Leave the plan unchanged while a
release is in flight. A later build keeps the store’s existing listing
unless it has its own reviewed plan.

The [release runbook](../../docs/RELEASE_AUTOMATION.md#store-listing-changes)
covers the separate Guard deployment, permissions, submission and recovery.
