import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';

// Core no-unused-vars does not see <Icon /> as a use of Icon; this marks JSX names, so unused imports are reported.
const jsxUsesVars = {
  create: (context) => ({
    JSXOpeningElement(node) {
      let name = node.name;
      while (name.type === 'JSXMemberExpression') name = name.object;
      if (name.type === 'JSXIdentifier') context.sourceCode.markVariableAsUsed(name.name, node);
    },
  }),
};

const QUERY_KEY_MESSAGE =
  'Use a key from common/constants/queryKeys.js; a hand-written key can silently match no query.';

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [js.configs.recommended, reactHooks.configs['recommended-latest'], reactRefresh.configs.vite],
    plugins: { local: { rules: { 'jsx-uses-vars': jsxUsesVars } } },
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'local/jsx-uses-vars': 'error',
      // A local `t` or `error` that hides the outer one breaks t('key') or drops the state it was meant to set.
      'no-shadow': 'error',
      'no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: "Property[key.name='queryKey'] > ArrayExpression", message: QUERY_KEY_MESSAGE },
        {
          selector:
            'CallExpression[callee.property.name=/^(get|set|ensure)Quer(y|ies)Data$/] > ArrayExpression.arguments:first-child',
          message: QUERY_KEY_MESSAGE,
        },
        {
          selector:
            'CallExpression[callee.object.name=/^(localStorage|sessionStorage|cacheService)$/] > .arguments:first-child:matches(Literal, TemplateLiteral)',
          message: 'Use a key from common/constants/storageKeys.js.',
        },
      ],
    },
  },
  {
    files: ['*.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/common/utils/logger.js'],
    rules: { 'no-console': 'off' },
  },
]);
