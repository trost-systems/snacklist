#!/bin/bash
# Fixed entry point owned by root, always run as the restricted worker.
set -euo pipefail
umask 077
user=$(id -un)
[[ $user =~ ^_snacklistci[23]?$ && $HOME == "/private/var/snacklist-ci${user#_snacklistci}/home" &&
   $PWD == "$HOME"/job-*/source && $# == 1 && -z ${GITHUB_TOKEN:-} && -z ${GH_TOKEN:-} ]] || exit 1

export CI=true FLUTTER_SUPPRESS_ANALYTICS=true BUNDLE_FROZEN=true SNACKLIST_MAC_CI=1
export FLUTTER_DIR="$HOME/flutter" PUB_CACHE="$HOME/pub" BUNDLE_PATH="$HOME/bundle"
export TMPDIR="$PWD/../tmp"
mkdir -p "$TMPDIR"

select_xcode() {
  local app
  for app in /Applications/Xcode{_27.3,-27.3,}.app; do
    [[ -d $app/Contents/Developer ]] || continue
    export DEVELOPER_DIR="$app/Contents/Developer"
    if /usr/bin/xcodebuild -version | grep -Fx 'Xcode 27.3'; then
      /usr/bin/xcodebuild -checkFirstLaunchStatus
      return
    fi
  done
  echo 'The Mac worker needs the stable Xcode 27.3.' >&2
  exit 1
}

packages=(
  app/pubspec.yaml app/pubspec.lock
  app/ios/Runner.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved
  app/ios/Runner.xcworkspace/xcshareddata/swiftpm/Package.resolved
)

select_xcode
case $1 in
  check)
    # No project commands, manifests or package downloads before the
    # controller's second live authorization check.
    /usr/bin/shasum -a 256 -c -s "${HOME%/home}/drivers.sha256"
    for file in "${packages[@]}"; do [[ -f $file && ! -L $file ]] || exit 1; done
    cmp "${packages[2]}" "${packages[3]}"
    [[ ! -e app/pubspec_overrides.yaml && ! -L app/pubspec_overrides.yaml &&
       ! -e app/.dart_tool && ! -L app/.dart_tool && ! -e app/build && ! -L app/build &&
       -x scripts/release/qualify-mac.sh && -x scripts/gates/ios.sh && -x scripts/gates/ios-storekit.sh ]]
    ;;
  test)
    # First rehearsal installs the pinned SDK. Each account subsequently
    # uses its own package managers with their standard network access.
    if [[ ! -x $FLUTTER_DIR/bin/flutter ]]; then
      (
        cd "$TMPDIR"
        curl -q --proto '=https' -fsS --retry 3 -o flutter.zip \
          'https://storage.googleapis.com/flutter_infra_release/releases/stable/macos/flutter_macos_arm64_3.50.0-stable.zip'
        echo 'ed2d08a3e3c023e84cbe9316d21bd88fda6ee9552f90c1eb4da41a07c170fb35  flutter.zip' | shasum -a 256 -c -
        ditto -x -k flutter.zip .
        [[ ! -e $FLUTTER_DIR && ! -L $FLUTTER_DIR ]]
        mv flutter "$FLUTTER_DIR"
      )
      "$FLUTTER_DIR/bin/flutter" config --no-analytics --enable-ios
      "$FLUTTER_DIR/bin/flutter" precache --ios
    fi
    export PATH="$FLUTTER_DIR/bin:$PATH"
    (
      cd app
      bundle check || bundle install --jobs 2 --retry 2
      flutter pub get --enforce-lockfile
    )
    scripts/release/qualify-mac.sh ios 2>&1 | tee "$TMPDIR/native.log"
    grep -F 'Update, retry and sign-in passed.' "$TMPDIR/native.log"
    grep -F 'phase storekit_tests' "$TMPDIR/native.log"
    grep -F 'Native checks passed. Evidence: ' "$TMPDIR/native.log"
    # A successful Xcode invocation must not silently change the tested pins.
    git diff --exit-code HEAD -- "${packages[@]}" app/Gemfile.lock
    ;;
  *) exit 2 ;;
esac
