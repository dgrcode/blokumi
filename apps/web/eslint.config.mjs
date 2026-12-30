import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';

// Next 15 exports flat configs directly; FlatCompat causes a circular reference.
const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  reactYouMightNotNeedAnEffect.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
];

export default eslintConfig;
