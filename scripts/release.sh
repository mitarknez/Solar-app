#!/usr/bin/env bash
# Bump the build number, regenerate the native projects, build the Android AAB
# and iOS archive and upload them to Google Play and App Store Connect.
# Arguments are passed to the fastlane lane, e.g.:
#   scripts/release.sh
#   scripts/release.sh platform:android track:alpha
# See fastlane/Fastfile for all options.
set -euo pipefail
cd "$(dirname "$0")/.."
exec fastlane release "$@"
