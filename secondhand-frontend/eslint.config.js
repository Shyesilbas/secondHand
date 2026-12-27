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

// Core no-undef does not look at JSX names either: a component used without an import only fails when it renders.
const jsxNoUndef = {
  create: (context) => ({
    JSXOpeningElement(node) {
      let name = node.name;
      while (name.type === 'JSXMemberExpression') name = name.object;
      if (name.type !== 'JSXIdentifier' || !/^[A-Z]/.test(name.name)) return;
      let scope = context.sourceCode.getScope(node);
      while (scope && !scope.set.has(name.name)) scope = scope.upper;
      if (!scope) context.report({ node: name, message: `'${name.name}' is used but not defined or imported.` });
    },
  }),
};

// The class lists of the design system, wherever they are written: a string or a template literal.
const classRule = (pattern, message) =>
  ['Literal[value', 'TemplateElement[value.raw'].map((selector) => ({
    selector: `${selector}=/${pattern}/]`,
    message,
  }));

const FOCUS_RULE = classRule('(^|\\s)focus-visible:ring-border-focus', 'Use the focus-ring class (index.css).');
const TEXT_XS_RULE = classRule(
  '(^|\\s|:)text-xs(\\s|$)',
  'Text starts at text-sm. A number or mark inside a small badge goes on the list in eslint.config.js.',
);

const QUERY_KEY_MESSAGE =
  'Use a key from common/constants/queryKeys.js; a hand-written key can silently match no query.';

const DATE_RULE = {
  selector: 'CallExpression[callee.property.name=/^toLocale(Date|Time)String$/]',
  message: 'Format dates with common/utils/dateFormat.js.',
};

const SOURCE_RULES = [
  DATE_RULE,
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
];

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [js.configs.recommended, reactHooks.configs['recommended-latest'], reactRefresh.configs.vite],
    plugins: { local: { rules: { 'jsx-uses-vars': jsxUsesVars, 'jsx-no-undef': jsxNoUndef } } },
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
      'local/jsx-no-undef': 'error',
      // A local `t` or `error` that hides the outer one breaks t('key') or drops the state it was meant to set.
      'no-shadow': 'error',
      'no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': ['error', ...SOURCE_RULES, ...FOCUS_RULE, ...TEXT_XS_RULE],
    },
  },
  {
    // Numbers and marks inside small badges, and code.
    files: [
      'src/admin/components/AdminShell.jsx',
      'src/ai/components/AuraMessageContent.jsx',
      'src/common/components/ErrorBoundary.jsx',
      'src/common/components/layout/header/HeaderIconButton.jsx',
      'src/common/components/layout/header/HeaderMenuItem.jsx',
      'src/common/components/ui/{Badge,Tabs}.jsx',
      'src/listing/components/ListingCard.jsx',
      'src/listing/components/attributes/CarDamageMap.jsx',
      'src/showcase/components/purchase/*.jsx',
    ],
    rules: { 'no-restricted-syntax': ['error', ...SOURCE_RULES, ...FOCUS_RULE] },
  },
  {
    files: ['src/common/utils/dateFormat.js'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['*.config.js', 'tests/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/common/utils/logger.js'],
    rules: { 'no-console': 'off' },
  },
]);
