# Snacklist launcher icons

Private Market draft. Open **Start-here.html** offline or inspect **Proof.png** at 100%. Follow both leaves and the bend in the check through the crops. The sheet uses illustrative launcher masks and colours. Device lighting, wallpaper and user settings will change the result.

**Index.csv** lists the files in this kit and six files in the selected Sprig identity ZIP. Paths start at each kit's root. Compare the SHA-256 column with the original file bytes when pairing the kits. The production app, store listings and launch screens retain their current artwork.

## iPhone and iPad

Keep both formats under the name **AppIcon** in the existing Runner target.

- **ios/Runner/AppIcon.icon** contains the [Icon Composer](https://developer.apple.com/documentation/xcode/creating-your-app-icon-using-icon-composer) source. One group holds the full-colour apple and its reverse. Its cream and ink backgrounds stay separate from the transparent foregrounds. A native SVG preview clipped the stroke on both cheeks, so these layers use the original paths rendered to 1024 px PNGs. The system supplies lighting, clear appearances and the final corner shape.
- **ios/Runner/Assets.xcassets/AppIcon.appiconset** contains the [single-size asset catalog](https://developer.apple.com/documentation/xcode/configuring-your-app-icon). The default 1024 × 1024 square is opaque RGB. Reuse that artwork for an App Store reference. Only the dark slot carries transparency so the system can supply its background. The tinted slot is a white silhouette on black, with the check cut through the fruit.
- Keep each canvas square. [Apple’s app icon guidance](https://developer.apple.com/design/human-interface-guidelines/app-icons) describes the system mask, supported appearances and layer treatments. Inspect the clear and tinted variants on both a light and a dark wallpaper before adopting them.

## Android

The [adaptive icon](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive) lives under **android/app/src/main/res**. Standard and round launchers both resolve the three separate drawable vectors through **mipmap-anydpi-v26**.

- Each 108 dp square has 18 dp of bleed per side. The paper reaches every edge. The apple alone moves in the foreground. The monochrome silhouette uses one opaque ink and a transparent check so the launcher can tint it.
- The dashed ring marks the guaranteed 66 dp circle within the 72 dp view. Both leaves and the check stay inside it. The labels report the farthest painted point from centre, rounded up to a hundredth of a dp.
- Only [legacy launcher PNGs](https://developer.android.com/codelabs/basic-android-kotlin-compose-training-change-app-icon) include a fixed rounded or circular mask. The five density folders run from 48 px at mdpi to 192 px at xxxhdpi.
- For the [Google Play listing](https://developer.android.com/distribute/google-play/resources/icon-design-specifications), use **lettering/symbol/avatar-512.png** from Sprig. It is a full 512 px square in 32-bit sRGB PNG, below 1024 KB. Play provides the shadow and corners.

## Web

The [web manifest](https://www.w3.org/TR/appmanifest/#icon-masks) keeps the central 80% diameter safe for a maskable icon. Use the existing **maskable-192.png** and **maskable-512.png** pair from Sprig. The Android ring is a separate constraint.

For the manifest’s standard icons, pair **web/icons/Icon-192.png** from this kit with **avatar-512.png** from Sprig. Use **avatar-180.png** for touch and **tab.svg** or **tab-48.png** for the favicon. Keep the published theme and startup colours unchanged during review.

## What we verified on 21 December 2026

- **Android Build Tools 36.0.0** compiled and linked the three drawables, both adaptive launchers and ten legacy PNGs in an isolated resource package. A browser proof reconstructed the vector paths from XML and measured the colour and mono radii at 30.17 and 31.67 dp. The check stayed distinct at 24, 32, 48 and 96 px.
- **Xcode 26.6** compiled the catalog alone and together with Icon Composer for iPhone and iPad, targeting iOS 17. The standalone catalog kept the dark image transparent. With both sources present Xcode generated an opaque dark image and three appearance stacks. Icon Composer previews covered default, dark, clear light, clear dark, tinted light and tinted dark.
- **Dark tint needs a device check.** [Icon Composer](https://developer.apple.com/documentation/xcode/creating-your-app-icon-using-icon-composer) gives the clear and tinted previews one shared Mono design. Full white at full opacity produced the clearest check among the tested fills. In the 120 px purple dark preview the check and adjacent fruit measured only 1.73∶1. The phone’s tint can change that result.

## Still to check on installed builds

Compare both leaves and the check at actual home screen and search sizes. Try iOS dark and clear on light and dark wallpapers, then dark tint with a deep blue or purple colour. Try Android with circular and rounded-square masks, system theming on and off, and launcher motion. Check the installed web icon separately.
