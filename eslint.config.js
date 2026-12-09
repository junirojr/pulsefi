import js from '@eslint/js';
import globals from 'globals';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';

const EXPLICIT_FLOW_SYNTAX_RULES = [
  {
    selector: 'ConditionalExpression',
    message:
      'Explicit Flow Coding: avoid ternary operators (? :); use guard clauses or helper functions.',
  },
  {
    selector: 'IfStatement[alternate]',
    message:
      'Explicit Flow Coding: avoid else branches; use early returns instead.',
  },
];

export default [
  {
    ignores: ['dist/**', 'node_modules/**'],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.es2022,
        ...globals.node,
      },
    },
    plugins: {
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      'react/jsx-uses-vars': 'error',
      'react/jsx-uses-react': 'off',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      'no-restricted-syntax': ['warn', ...EXPLICIT_FLOW_SYNTAX_RULES],
    },
  },
  {
    files: [
      'src/services/supabaseRestClient.js',
      'src/services/cloud/**/*.js',
      'src/components/cloud/**/*.jsx',
      'src/components/views/**/*.jsx',
      'src/components/layout/**/*.jsx',
      'src/hooks/useAppModals.js',
      'src/domain/appHelpers.js',
    ],
    rules: {
      'no-restricted-syntax': ['error', ...EXPLICIT_FLOW_SYNTAX_RULES],
    },
  },
];
