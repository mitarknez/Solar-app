fastlane documentation
----

# Installation

Make sure you have the latest version of the Xcode command line tools installed:

```sh
xcode-select --install
```

For _fastlane_ installation instructions, see [Installing _fastlane_](https://docs.fastlane.tools/#installing-fastlane)

# Available Actions

### release

```sh
[bundle exec] fastlane release
```

Bump the build number, build both apps and upload them to Google Play and App Store Connect

### promote_ios

```sh
[bundle exec] fastlane promote_ios
```

Distribute an already uploaded iOS build to TestFlight External testers

### bump

```sh
[bundle exec] fastlane bump
```

Bump the build number in app.json without building

----

This README.md is auto-generated and will be re-generated every time [_fastlane_](https://fastlane.tools) is run.

More information about _fastlane_ can be found on [fastlane.tools](https://fastlane.tools).

The documentation of _fastlane_ can be found on [docs.fastlane.tools](https://docs.fastlane.tools).
