---
name: release
description: >-
  Bump the shared build number, regenerate the native projects, build signed
  Android (AAB) and iOS (archive) release builds, and upload them to Google Play
  and App Store Connect / TestFlight via scripts/release.sh and
  fastlane/Fastfile. Use when the user asks to release, publish, ship, deploy,
  or upload Solar Monitor to Google Play and/or the App Store / TestFlight, make
  a store build, bump the build number and upload (for both platforms or a
  single platform), or invokes /release.
---

# Release Solar Monitor (Antigravity Wrapper)

This skill builds directly on the project's canonical release skill in
[`.claude/skills/release/SKILL.md`](../../../.claude/skills/release/SKILL.md)
(which drives [`scripts/release.sh`](../../../scripts/release.sh) and
[`fastlane/Fastfile`](../../../fastlane/Fastfile)).

## Step 0: Load the Canonical Release Procedure

Before doing anything else, read `.claude/skills/release/SKILL.md` in full and
follow its steps, option mappings, failure-handling rules, version-commit rules,
and reporting format as the **single source of truth**. If any flag or lane
behavior is unclear, verify against `fastlane/Fastfile`.

## Antigravity Adaptations

Apply these tool and runtime mappings whenever `.claude/skills/release/SKILL.md`
references Claude-specific conventions:

1. **Parse arguments from the user's message** instead of `$ARGUMENTS`:
   - `android` / `ios` → `platform:android` / `platform:ios` (default: both)
   - Play track (`internal`, `alpha`, `beta`, `production`) → `track:<name>`
     (default: `internal`, which also auto-promotes `internal` → `alpha`)
   - `no-promote` / skip Play alpha & TestFlight external promotion → `promote:false`
   - TestFlight external group override → `group:<name>` (default: `"External testers"`)
   - TestFlight "What's New" override → `changelog:<text>` (default: human-readable summary of all commits since the previous release)
   - `draft` → `status:draft`
   - Semantic version (`X.Y.Z`) → `version:<v>` (sets `expo.version` in `app.json`)
   - `no-bump` / keep build number → `bump:false`

2. **Check the working tree first (sandboxed)**:
   - Run `git status --short` inside the standard sandbox.
   - If uncommitted changes exist under `src/`, `assets/`, `plugins/`, or in
     `app.json`, ask the user whether to commit them first or release as is.
   - Note whether `app.json` already has changes; Step 5 needs to know.
   - If the user asks to commit first, use Conventional Commits format in
     English (`feat(scope): ...`, `fix(scope): ...`, `docs: ...`, `chore: ...`,
     `refactor(scope): ...`) and do not push unless asked.

3. **Draft human-readable "What's New" notes (sandboxed)**:
   - Unless `platform:android`, `promote:false`, or an explicit `changelog:<text>`
     was provided, inspect all commits since the previous `chore(release):`
     commit (running `git log` inside the standard sandbox) and synthesize them
     into a single human-readable, user-facing "What's New" message following
     Step 2 of `.claude/skills/release/SKILL.md` (combining multiple commits
     into one concise message and omitting conventional-commit prefixes,
     technical implementation details, and internal chores).
   - Pass the drafted message to `scripts/release.sh` as `changelog:"<message>"`.

4. **Run `scripts/release.sh` as a standalone background command**:
   - Invoke `scripts/release.sh` directly from the repo root with literal
     arguments (avoid chaining with `&&` or shell wrappers):
     ```bash
     scripts/release.sh [platform:<p>] [track:<t>] [promote:false] [group:<g>] [changelog:"<text>"] [status:draft] [version:<v>] [bump:false]
     ```
   - **Background execution**: Prebuild, clean builds, uploads, and TestFlight
     processing wait take 20–40 minutes. Instead of Claude's
     `run_in_background`, run `scripts/release.sh` with `run_command` using
     `WaitMsBeforeAsync: 5000` and `NotificationTimeoutSeconds: 3000`. Once
     backgrounded, stop calling tools and wait for the automatic completion
     notification — do not poll in a loop.
   - **Sandbox requirement**: `scripts/release.sh` requires network access
     (Google Play API, App Store Connect, CocoaPods / `expo prebuild`), macOS
     Keychain / Xcode account signing, and access to store credentials outside
     the workspace (`~/.config/photosmetadata/play-service-account.json` /
     `$SOLAR_PLAY_JSON_KEY`, `~/.config/solar/asc-api-key.json` /
     `$SOLAR_ASC_API_KEY` / `$APP_STORE_CONNECT_API_KEY_PATH`, and
     `~/.config/solar/android-signing.properties` / `$SOLAR_ANDROID_SIGNING`).
     If a sandboxed run blocks on network, Keychain, or credentials, re-run the
     same `scripts/release.sh` command with `BypassSandbox: true` (keeping the
     same `toolSummary`).
   - When the task finishes, inspect the end of the output (or check the task
     log via `manage_task` `status`) to confirm success or diagnose any failure
     using Step 4 of `.claude/skills/release/SKILL.md`.

5. **Commit and push the version bump**:
   - Run `git diff app.json` (sandboxed) and verify only `versionCode`,
     `buildNumber`, and top-level `version` changed (or ask first if `app.json`
     already had unrelated edits from Step 2).
   - Commit and push as separate commands (try sandboxed first; re-run with
     `BypassSandbox: true` if blocked on `.git` write access or network):
     ```bash
     git commit -m "chore(release): <version> (<build>)" -- app.json
     git push
     ```
   - Skip `git push` only if the user explicitly asked not to push.

6. **Report the outcome**:
   - Report the released version and build number, plus the destination/status
     for each platform (TestFlight `"External testers"` distribution and the
     "What's New" notes that were set for iOS, or processing note if
     `promote:false`; Play track, `internal` → `alpha` promotion status, or
     `draft` rollout reminder for Android) as defined in Step 6 of
     `.claude/skills/release/SKILL.md`.
