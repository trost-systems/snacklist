# Market on a test device

The [platform kit](README.md) contains the launchers. `stage.mjs` collects 29 launcher files and builds ten more startup files. The shipping generator reads the same selection from [`design/app-icon/market/`](../../app-icon/market/) and writes it into the app's real icon and splash slots (`node design/app-icon/build.mjs`). Site, email, MCP, Alexa, store listing icons and the in-app brand marks stay on the previous Soft tile art until those surfaces switch separately.

Use the repo’s Node version, `unzip`, local Playwright and its Chromium build. Build both the [Sprig](../lettering/README.md) and [platform](README.md) kits first. Run the following from the repository root with a new folder name directly under `/tmp` or the host temporary directory.

```sh
node design/studio/platform/stage.mjs --out /tmp/snacklist-market-icons-qa
node design/studio/platform/stage.mjs --out /tmp/snacklist-market-icons-qa --check
```

The first command writes a new folder with a sorted `SHA256SUMS`. The second verifies every file, including the inventory. Both commands reject symlinks in the inputs or output. Keep the same Chromium build for both. The script compares the selected files against the platform index and the launchers against their combined SHA-256. A change to the kit’s ZIP timestamps or proof sheet does not require a new pin. When intentionally replacing the mark, check the selected files side by side before updating the launcher digest, then refresh `design/app-icon/market/` and regenerate with `node design/app-icon/build.mjs`.

## What to build

Apply the following slots to the app tree (also what `design/app-icon/build.mjs` writes for those paths). Replace the two iOS icon directories together to remove unused layers from the old icon. Leave the launch image catalog metadata, Android styles, Web manifest and page backgrounds in place. `design/app-icon/build.mjs --check` compares published files in the main checkout.

| Overlay / target | Source and role |
| --- | --- |
| `ios/Runner/AppIcon.icon/` | Platform Icon Composer source and two PNG layers |
| `ios/Runner/Assets.xcassets/AppIcon.appiconset/` | Platform default, dark and tinted 1024px catalog slots |
| `android/app/src/main/res/drawable/ic_launcher_{background,foreground,monochrome}.xml` | Platform adaptive layers |
| `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher{,_round}.xml` | Platform adaptive launcher and round launcher |
| `android/app/src/main/res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher{,_round}.png` | Platform 48/72/96/144/192px legacy icons |
| `web/icons/Icon-192.png` | Platform standard 192px icon |
| `web/icons/Icon-512.png` | Sprig `lettering/symbol/avatar-512.png` |
| `web/icons/Icon-maskable-{192,512}.png` | Sprig `lettering/symbol/maskable-{192,512}.png` |
| `web/icons/apple-touch-icon.png` | Sprig `lettering/symbol/avatar-180.png` |
| `web/favicon.svg`, `web/favicon.png` | Sprig `lettering/symbol/tab.svg`, `tab-48.png` |
| `ios/Runner/Assets.xcassets/LaunchImage.imageset/LaunchImage*.png` | Both modes at 1×, 2× and 3× |
| `android/app/src/main/res/drawable{,-night}/splash_mark.xml` | System splash on Android 12 and newer, launch background on earlier versions |
| `web/splash/mark-{light,dark}.svg` | Browser startup before Flutter’s first frame |

## What to look for

A full-colour apple appears in light mode. Dark mode uses the cream silhouette with the open check. Both come from the same [Sprig vectors](../lettering/signatures.mjs) as the launcher. Each mark sits in a 104-unit square on a 128-unit surface. The Android drawing uses a 288 dp canvas and keeps the full mark within the central 192 dp diameter.

Check a cold launch, a return from the background and a fresh browser install. Follow both leaves and the bend of the check through the transition. On iOS try dark and clear appearances on both light and dark wallpapers, then apply deep blue and purple tints. On Android try a round mask, a squircle and themed icons. Verify the icon, splash, first frame and wordmark separately. Launch stays silent.

**Note.** The Market launcher and splash ship with the app binary. They are not gated by `market-quick-add`. The in-app Market UI remains behind its flags.
