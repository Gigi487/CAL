/**
 * Expo config plugin: keep C++ object file paths under Windows' 260-character limit.
 *
 * React Native's native modules (Reanimated, Worklets, Gesture Handler codegen...) are
 * built with CMake + Ninja. When a source lives outside the build directory CMake
 * mirrors its absolute path inside the object directory, which easily exceeds MAX_PATH
 * on Windows ("Filename longer than 260 characters"), and the Ninja bundled with AGP's
 * default CMake 3.22.1 has no long-path support.
 *
 * Expo's root Gradle plugin reads `expo.android.cmakeObjectPathMax` and passes it as
 * CMAKE_OBJECT_PATH_MAX to every native module (default 1024). Setting it to 256 makes
 * CMake replace overlong object directories with a hash so every object path fits.
 * It has no effect on macOS/Linux builds beyond slightly shorter object names.
 */
const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'expo.android.cmakeObjectPathMax';
const VALUE = '256';

module.exports = function withShortObjectPaths(config) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === 'property' && item.key === KEY));
    cfg.modResults.push({ type: 'comment', value: 'Keep CMake object paths under the Windows MAX_PATH limit (plugins/with-short-object-paths.js)' });
    cfg.modResults.push({ type: 'property', key: KEY, value: VALUE });
    return cfg;
  });
};
