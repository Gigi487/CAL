const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations (.sql) are imported as strings through babel-plugin-inline-import.
config.resolver.sourceExts.push('sql');

module.exports = config;
