#!/usr/bin/env bash
# Installs scripts/ci/maven-central-mirror.init.gradle into Gradle's init.d for this job.
# flutter build and gradlew both read ~/.gradle/init.d (or $GRADLE_USER_HOME), including a
# Flutter plugin's own buildscript repositories. Issue 867.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dest="${GRADLE_USER_HOME:-$HOME/.gradle}/init.d"
mkdir -p "$dest"
cp "$here/maven-central-mirror.init.gradle" "$dest/maven-central-mirror.init.gradle"
