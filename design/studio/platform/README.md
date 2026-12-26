# Private launcher study

Open `../out/platform/Start-here.html` offline. [Use.md](Use.md) maps the native slots to the files, links each decision to platform guidance and lists the device checks still open. The draft uses the existing [Sprig apple](../lettering/README.md). Nothing in this folder feeds a release.

For a native review, [stage the launcher and startup files](STAGE.md) in a temporary directory after rebuilding the kits.

## Rebuild and verify

Run from the repository root with Node 24, the local Playwright and Chromium from `e2e/`, zip and unzip. The default identity input is `design/studio/out/Snacklist-Sprig.zip`.

```sh
node design/studio/platform/build.mjs
node design/studio/platform/build.mjs --check
```

For a versioned identity, set `SPRIG` to the path of the selected ZIP and pass it to both commands. The filename must be `Snacklist-Sprig-<revision>.zip`, where the revision is the first 16 lowercase hex digits of the ZIP's SHA-256. The builder reads the archive in place. Each Sprig row in `Index.csv` records the SHA-256 of that exact member's bytes, including any final newline.

```sh
node design/studio/platform/build.mjs --sprig "$SPRIG"
node design/studio/platform/build.mjs --check --sprig "$SPRIG"
```

The first command writes `design/studio/out/platform/` and `design/studio/out/Snacklist-Platform.zip`. The second regenerates the files in memory and compares every file and archive entry byte for byte. Run both with the same browser and host. The zip container can carry different timestamps.

The renderer reads back the XML paths, verifies their strokes against the original apple, measures painted pixels at 16 samples per dp and samples the colour and mono checks at four sizes. It verifies iOS colour channels, square corners and the grayscale counter. It also checks the offline proof at 320–1080 px, including 358 and 712 px. Both modes verify the shared SVGs, the 512 px Play format and every pixel of the referenced PNGs and 1024 px default against their source drawings.

## Local SDK checks

Use Android SDK 36 with Build Tools 36.0.0 in `ANDROID_HOME`, or Xcode 26.6 with an iOS simulator runtime and Icon Composer. These checks use the draft output and temporary compiler directories. They leave the installed app alone.

```sh
node design/studio/platform/native.mjs android
node design/studio/platform/native.mjs ios --probe
```

Android links a resource package with the launcher names from the real manifest. Xcode compiles the iPhone and iPad sources together and the fallback set independently. The six native 120 px previews in `out/platform/Xcode.png` are local evidence outside the portable zip.

### Dark tint experiment, 21 December 2026

The optional `--probe` changes the shared Mono fill or opacity in temporary copies. It compares median linear sRGB luminance in 3 × 3 pixel patches centred at (55, 76) in the bend of the check and (73, 76) in the fruit. The ratios describe this preview only.

| Mono fill | Opacity | Tinted dark | Tinted light | Clear dark | Clear light |
| --- | --- | --- | --- | --- | --- |
| White | 100% | 1.73 | 3.43 | 7.86 | 2.86 |
| 80% white | 100% | 1.49 | 2.73 | 5.50 | 2.35 |
| 55% white | 100% | 1.25 | 1.99 | 3.29 | 1.82 |
| White | 75% | 1.44 | 2.58 | 5.05 | 2.24 |

Keep the white silhouette at full opacity. It gave the clearest check in all four variants. Changing only Icon Composer’s preview tint to 0.12 or 0.30 yielded 4.21 and 6.47 in Tinted Dark. The user controls that colour. Deep purple remains the first case to inspect on an installed build.
