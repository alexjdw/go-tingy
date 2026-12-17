// ESLint flat config.
//
// Layers, in order:
//   1. ESLint core "recommended"
//   2. eslint-config-expo        React, react-hooks, import and Expo/React Native rules
//   3. typescript-eslint "recommended" (+ a few type-aware rules that catch real bugs)
//   4. eslint-config-prettier    turns off rules that conflict with Prettier (formatting is Prettier's job)
const { defineConfig, globalIgnores } = require('eslint/config');
const js = require('@eslint/js');
const globals = require('globals');
const tseslint = require('typescript-eslint');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  globalIgnores([
    'dist/',
    '.expo/',
    'node_modules/',
    'coverage/',
    'web-build/',
    'tests/fixtures/',
    '.native-test/',
    'desktop/',
    'scraped/',
  ]),

  js.configs.recommended,
  expoConfig,
  tseslint.configs.recommended,

  {
    // Type-aware rules (need the TypeScript program, so TS files only).
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
      '@typescript-eslint/consistent-type-imports': [
        'warn',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      // `_`-prefixed names are intentionally unused
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          args: 'after-used',
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },

  {
    // Plain Node code: tests, scripts, tooling config.
    files: ['tests/**', 'scripts/**', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },

  {
    // CommonJS tooling config and scripts legitimately use require().
    files: ['*.config.js', 'scripts/**/*.js'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },

  {
    // Tests: node:test's describe/it return promises that the runner collects, so awaiting them is noise;
    // and the `assert.ok(x!)` / non-null style is fine in assertions.
    files: ['tests/**'],
    rules: {
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },

  {
    // TypeScript already reports a missing member of a namespace import, and this rule is the slowest one.
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'import/namespace': 'off' },
  },

  {
    // The pure folders are libraries: they know nothing about React or the app. Libraries never import the app side
    // (storage, ui, ogs and the built-in sample data); the app side may import freely. See okf/architecture/target.md.
    files: ['src/{core,domain}/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-native', 'react-native/*'], message: 'This folder stays free of React.' },
            {
              group: [
                '**/storage',
                '**/storage/**',
                '**/ui',
                '**/ui/**',
                '**/ogs',
                '**/ogs/**',
                '**/data/**',
                '**/App',
              ],
              message: 'A library must not import the app side. Move the shared type or function inward.',
            },
          ],
        },
      ],
    },
  },

  {
    // Popups (lists, menus, dialogs) go in a Modal, which sits above the whole app. A z-index only ranks a view inside its own
    // stacking context (a header row, a list header), so a list opened there ends up behind its neighbours. See okf/architecture/overlays.md.
    files: ['src/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "Property[key.name='zIndex']",
          message: 'Do not rank views with zIndex: draw a popup in a Modal (see DropdownButton).',
        },
      ],
    },
  },

  {
    // Size: a file past 300 lines warns. Files that are already past it are listed below at their current size as an
    // error, so they cannot grow; lower a number when a file shrinks, and delete the entry once it is under 300.
    files: ['src/**'],
    rules: { 'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }] },
  },
  // Baseline, counted without blank lines and comments, as of 2026-12-16.
  {
    files: ['src/ui/screens/Editor.tsx'],
    rules: { 'max-lines': ['error', { max: 419, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/ui/screens/CreateLessons.tsx'],
    rules: { 'max-lines': ['error', { max: 504, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/domain/study/engine.ts'],
    rules: { 'max-lines': ['error', { max: 533, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/ui/screens/Study.tsx'],
    rules: { 'max-lines': ['error', { max: 497, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/ui/screens/Browse.tsx'],
    rules: { 'max-lines': ['error', { max: 490, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/ui/components/Board.tsx'],
    rules: { 'max-lines': ['error', { max: 347, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/ui/screens/FromGame.tsx'],
    rules: { 'max-lines': ['error', { max: 338, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/ui/screens/SkillbuilderScreen.tsx'],
    rules: { 'max-lines': ['error', { max: 308, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/ogs/convert.ts'],
    rules: { 'max-lines': ['error', { max: 304, skipBlankLines: true, skipComments: true }] },
  },

  prettier,
]);
