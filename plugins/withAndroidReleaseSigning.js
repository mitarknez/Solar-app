// Signs Android release builds with the upload key described in a properties
// file kept outside the repo (never commit it):
//
//   ~/.config/solar/android-signing.properties   (override: SOLAR_ANDROID_SIGNING env var)
//     storeFile=/absolute/path/to/upload-keystore.jks
//     storePassword=...
//     keyAlias=upload
//     keyPassword=...
//
// Without that file release builds fall back to the debug key, as in a fresh
// Expo project, so local `expo run:android --variant release` still works.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @solar-release-signing';

const LOADER = `${MARKER}
def solarSigningFile = file(System.getenv("SOLAR_ANDROID_SIGNING") ?: "\${System.getProperty('user.home')}/.config/solar/android-signing.properties")
def solarSigning = new Properties()
if (solarSigningFile.exists()) {
    solarSigningFile.withInputStream { solarSigning.load(it) }
}
def solarHasReleaseKey = solarSigning.getProperty('storeFile') != null

`;

const RELEASE_SIGNING_CONFIG = `
        release {
            if (solarHasReleaseKey) {
                storeFile file(solarSigning.getProperty('storeFile'))
                storePassword solarSigning.getProperty('storePassword')
                keyAlias solarSigning.getProperty('keyAlias')
                keyPassword solarSigning.getProperty('keyPassword')
            }
        }`;

function replaceOnce(source, search, replacement, what) {
  const index = source.indexOf(search);
  if (index === -1) {
    throw new Error(`withAndroidReleaseSigning: couldn't find ${what} in android/app/build.gradle`);
  }
  return source.slice(0, index) + replacement + source.slice(index + search.length);
}

function applySigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  let out = replaceOnce(gradle, '\nandroid {', `\n${LOADER}android {`, 'the android block');

  // Add a release signing config after the debug one.
  out = out.replace(
    /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/,
    (match) => match + RELEASE_SIGNING_CONFIG
  );
  if (!out.includes(RELEASE_SIGNING_CONFIG)) {
    throw new Error('withAndroidReleaseSigning: couldn\'t find signingConfigs.debug in android/app/build.gradle');
  }

  // Point the release build type at it (the template uses the debug key).
  out = out.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig solarHasReleaseKey ? signingConfigs.release : signingConfigs.debug'
  );
  if (!out.includes('signingConfig solarHasReleaseKey')) {
    throw new Error('withAndroidReleaseSigning: couldn\'t find the release build type\'s signingConfig');
  }
  return out;
}

module.exports = function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withAndroidReleaseSigning: only Groovy build.gradle is supported');
    }
    cfg.modResults.contents = applySigning(cfg.modResults.contents);
    return cfg;
  });
};
