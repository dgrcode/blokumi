module.exports = {
  testEnvironment: 'node',
  // Metro defines __DEV__; jest does not, and runtime.ts branches on it.
  globals: { __DEV__: true },
  transform: {
    '^.+\\.[jt]sx?$': [
      'babel-jest',
      {
        configFile: './babel.config.js',
        // Disable the reanimated plugin in tests (it needs native context)
        plugins: [['inline-import', { extensions: ['.sql'] }]],
        presets: [['babel-preset-expo', { jsxRuntime: 'automatic' }]],
      },
    ],
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@workspace/shared/(.*)$': '<rootDir>/../../packages/shared/src/$1',
    '^expo-application$': '<rootDir>/src/__mocks__/expo-application.ts',
    '^expo-constants$': '<rootDir>/src/__mocks__/expo-constants.ts',
    '^expo-secure-store$': '<rootDir>/src/__mocks__/expo-secure-store.ts',
    '^expo-sqlite/kv-store$': '<rootDir>/src/__mocks__/expo-sqlite-kv-store.ts',
    '^expo/virtual/env$': '<rootDir>/src/__mocks__/expo-virtual-env.ts',
  },
  setupFilesAfterEnv: [
    '<rootDir>/src/db/__tests__/helpers/sqlite-test-setup.ts',
  ],
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)'],
  transformIgnorePatterns: ['node_modules/(?!(drizzle-orm|nanoid)/)'],
};
