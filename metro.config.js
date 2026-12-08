const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rootPattern = __dirname.split(path.sep).map(escape).join('[/\\\\]');
const localBuildFiles = new RegExp(
  '^' + rootPattern + '[/\\\\](?:\\.android-sdk|\\.gradle-local|\\.credentials|credentials\\.json|artifacts)(?:[/\\\\]|$)',
);
const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  localBuildFiles,
];

module.exports = config;
