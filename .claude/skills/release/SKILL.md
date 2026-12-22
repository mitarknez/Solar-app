---
name: release
description: Bump the shared build number, regenerate the native projects, build signed Android (AAB) and iOS (archive) release builds and upload them to Google Play and App Store Connect / TestFlight. Use when the user asks to release, publish, ship, deploy or upload Solar Monitor to the Play Store and/or App Store, make a new store or TestFlight build, or bump the build number and upload — also when they name only one platform.
argument-hint: "[android|ios] [internal|alpha|beta|production] [draft] [X.Y.Z] [no-bump]"
---

# Release to Google Play and App Store Connect

Releases go through `scripts/release.sh`, which runs the `release` lane in
`fastlane/Fastfile`. This is an Expo app with Continuous Native Generation:
`ios/` and `android/` are generated and git-ignored, so the version and build
number live in `app.json` (`expo.version`, `android.versionCode`,
`ios.buildNumber`) and both apps share one build number. The lane:

1. bumps the build number in `app.json` to one above the highest local number
   and every Play track (App Store Connect isn't queried),
2. regenerates the native projects with `npx expo prebuild --clean` (only the
   released platform; this also runs `pod install`). Never edit `ios/` or
   `android/` by hand: they are wiped on every release,
3. builds `:app:bundleRelease`, signed with the upload key from
   `~/.config/solar/android-signing.properties` (override with
   `SOLAR_ANDROID_SIGNING`; the same key as Klimerko, wired in by
   `plugins/withAndroidReleaseSigning.js`), and archives the `SolarMonitor`
   scheme (app + `ExpoWidgetsTarget` widget). Outputs go to `build/release/`,
4. exports and uploads the archive with `fastlane/ExportOptions.plist`, which
   signs and authenticates with the Apple account signed into Xcode (team
   TW68ZA4M6A, also `ios.appleTeamId` in `app.json`),
5. uploads the AAB to Google Play with the service account key
   `~/.config/photosmetadata/play-service-account.json` (override with
   `SOLAR_PLAY_JSON_KEY`), and when uploading to `internal` (the default)
   also promotes the build from `internal` to `alpha` (pass `promote:false` to
   skip),
6. waits for App Store Connect to finish processing the uploaded iOS build and
   distributes it to the TestFlight `"External testers"` group via
   `upload_to_testflight` (`distribute_only: true`), authenticating with the
   App Store Connect API key JSON at `~/.config/solar/asc-api-key.json` (a
   symlink to Klimerko's key; override with `SOLAR_ASC_API_KEY` or
   `APP_STORE_CONNECT_API_KEY_PATH`) and setting "What's New" from a
   human-readable summary of the changes since the previous release (pass
   `promote:false` to skip, or `changelog:<text>` to override).

Both apps are built before either is uploaded, so a failed build uploads nothing.
The JS bundle embeds the `EXPO_PUBLIC_*` values from `.env.local`; a release
built on a machine without that file won't work.

## Arguments

From `$ARGUMENTS`:
- `android` or `ios`: release only that platform → `platform:android` / `platform:ios` (default: both)
- a Play track: `internal` (default, also promotes to `alpha`), `alpha` (closed testing), `beta` (open testing), `production` → `track:<name>`
- `no-promote` → `promote:false` (skip promoting Play `internal` → `alpha` and iOS TestFlight → `"External testers"`)
- `group:<name>`: override the TestFlight external group (default: `"External testers"`)
- `changelog:<text>`: override the TestFlight "What's New" notes (default: human-readable summary of all commits since the previous release)
- `draft` → `status:draft` (finish the rollout in Play Console)
- a version such as `1.1.0` → `version:1.1.0` (sets `expo.version` in `app.json`)
- `no-bump` → `bump:false` (rebuild with the current build number)

## Steps

1. **Check the working tree.** Run `git status --short`. Uncommitted changes
   under `src/`, `assets/`, `plugins/` or in `app.json` ship in the build. Ask
   whether to commit them first (use the `commit` skill) or release as is.
   Note whether `app.json` already has changes; step 5 needs to know.

2. **Draft human-readable "What's New" notes** (whenever releasing iOS with
   promotion enabled and the user did not pass an explicit `changelog:<text>`):
   - Find the previous release commit (`chore(release):`) and inspect all
     non-release commits since then:
     ```bash
     git log <last-release>..HEAD --no-merges --reverse --format="%s%n%b"
     ```
     (If there is no release commit yet, use the last ~10 commits. If `HEAD`
     is already a `chore(release):` commit — for example when retrying
     `fastlane promote_ios` — inspect the range from the previous
     `chore(release):` commit up to the latest non-release commit. If
     releasing uncommitted changes as is from step 1, include those changes
     too.)
   - Synthesize the commits into a **single concise, human-readable,
     user-facing "What's New" message** for TestFlight testers (in plain
     English, unless the user asks for another language):
     - If there are multiple commits, combine them into one cohesive message
       (a short sentence/paragraph or concise bullet list).
     - Focus on user-visible features, UI improvements, and bug fixes rather
       than raw git commit text.
     - Strip conventional-commit prefixes (`feat(...):`, `fix(...):`), internal
       implementation details (file/component/hook/API names),
       `Co-Authored-By:` trailers, and purely internal/maintenance commits
       (dependency bumps, CI, refactors, chores). If only internal changes
       exist, use `"Bug fixes and improvements."`.
     - Keep it concise and well under TestFlight's 4,000-character limit.
   - Pass the drafted message to `scripts/release.sh` via
     `changelog:"<message>"` (avoid unescaped double quotes; use `\n` or real
     newlines for multi-line bullet lists).

3. **Run the release** from the repo root with the mapped arguments:
   ```bash
   scripts/release.sh [platform:<p>] [track:<t>] [promote:false] [group:<g>] [changelog:"<text>"] [status:draft] [version:<v>] [bump:false]
   ```
   Prebuild, clean builds of both apps, the uploads and the TestFlight
   processing wait take 20–40 minutes, longer than a foreground command may
   run, so start it with `run_in_background` and wait for the completion
   notification. Then read the end of the output.

4. **On failure**, show the error and stop. Don't retry with different options
   without asking. The output says which step failed:
   - **Missing App Store Connect API key or Android signing file**: fails
     fast before building. Create the missing file under `~/.config/solar/`
     (see the paths above), or for the ASC key rerun with `promote:false`.
   - **Prebuild failed** (config plugin error, `pod install`): nothing was
     built. After the fix, rerun with `bump:false`.
   - **Build failed**: nothing was uploaded. After the fix, rerun with
     `bump:false` so the build number isn't skipped.
   - **iOS upload failed**: Android wasn't uploaded either (iOS uploads first).
     Rerun with `bump:false`, or without it if App Store Connect says the build
     number was already used (e.g. it was uploaded from Xcode Organizer).
     "No suitable application records were found" means the app record
     doesn't exist in App Store Connect yet: the user has to create it (My
     Apps → + → New App, bundle ID `io.github.mitarknez.solar`); the API
     can't.
   - **App Store Connect rejects the version** ("train closed" or
     `CFBundleShortVersionString` must be higher): ask the user for a new
     version and rerun with `version:<v> bump:false`.
   - **Xcode account or signing errors** ("No Accounts", "No signing
     certificate", App Group not registered): the user has to sign in under
     Xcode > Settings > Accounts. This can't be fixed from the terminal. If
     the run looks stuck at the upload, macOS may be waiting for the user to
     allow keychain access.
   - **Play upload failed**: iOS is already on App Store Connect. Rerun with
     `platform:android bump:false` (and then `fastlane promote_ios` if iOS
     TestFlight distribution hasn't run yet). If the error is "Only releases
     with status draft may be created on draft app", add `status:draft`. If
     the package isn't found or the caller lacks permission, the app doesn't
     exist in Play Console yet or the service account hasn't been given access
     to it (Play Console → Users and permissions).
   - **TestFlight external distribution failed**: both binaries are already
     uploaded. If the group doesn't exist, the user has to create the
     `"External testers"` group in App Store Connect → TestFlight. Retry just
     the iOS promotion without rebuilding via `fastlane promote_ios`
     (optionally passing `build:<n> version:<v>` and `changelog:"<text>"`).

5. **Commit and push the version change** so git and the remote match the
   stores. Run `git diff app.json`. If anything besides the `versionCode`,
   `buildNumber` or top-level `version` lines changed (for example work in
   progress noted in step 1), ask before committing it. Otherwise commit and
   push:
   ```bash
   git commit -m "chore(release): <version> (<build>)" -- app.json
   git push
   ```
   Skip `git push` only if the user explicitly asked not to push.

6. **Report** the version and build number, and where each app went:
   - **iOS**: uploaded to App Store Connect and distributed to the TestFlight
     `"External testers"` group (include the "What's New" notes that were set;
     a new marketing version may still require Beta App Review before testers
     receive it). If `promote:false` was passed, note that it is on App Store
     Connect only and will appear in TestFlight after processing (5–30
     minutes). Submitting for App Store review is a separate step in App Store
     Connect.
   - **Android**: the Play track and status. For `draft`, remind the user to
     roll it out in Play Console.

## Without Claude

`scripts/release.sh` does the same from a terminal. `fastlane promote_ios`
distributes an already uploaded iOS build to `"External testers"`.
`fastlane bump` only bumps the build number in `app.json`.
