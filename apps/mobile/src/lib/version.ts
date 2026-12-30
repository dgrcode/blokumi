import Constants from 'expo-constants';

/**
 * Returns `extra.bundleVersion` when it is a string, else the app `version`.
 * Returns `undefined` when neither value exists.
 */
export const getDisplayVersion = (): string | undefined => {
  const bundleVersion = Constants.expoConfig?.extra?.bundleVersion;

  return typeof bundleVersion === 'string'
    ? bundleVersion
    : Constants.expoConfig?.version;
};
