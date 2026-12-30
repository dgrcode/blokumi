const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch the whole monorepo so Metro can resolve workspace packages
config.watchFolders = [monorepoRoot];

// Resolve packages first from the mobile app, then from the monorepo root.
// This ensures a single React instance is used regardless of which pnpm
// virtual store entry a transitive dependency resolves through.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// Resolve react and react-native, and their subpaths, as if the mobile app
// imported them. A dependency in the pnpm store that does not declare react as
// a peer finds the hoisted `node_modules/.pnpm/node_modules/react` instead,
// which pnpm may point at the web app's react@19.2.3. Two copies of React
// fail with "Cannot read property 'useMemo' of null". `extraNodeModules`
// cannot prevent this: Metro reads it only when the normal lookup fails.
const pinnedPackages = ['react', 'react-native'];
const mobileOrigin = path.resolve(projectRoot, 'package.json');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const pinned = pinnedPackages.some(
    name => moduleName === name || moduleName.startsWith(`${name}/`)
  );
  const origin = pinned
    ? { ...context, originModulePath: mobileOrigin }
    : context;
  return context.resolveRequest(origin, moduleName, platform);
};

config.resolver.sourceExts.push('sql');

module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
});
