const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
// @ctf/engine is a symlink to TypeScript source outside this folder
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../../packages/engine')];

module.exports = config;
