// ESLint, set up as https://docs.expo.dev/guides/using-eslint/ describes: Expo's flat config
// plus this project's rules. How the severities work is in AGENTS.md ("Lint is a gate, and its
// warnings only ratchet down"): an ERROR is a rule the repo already satisfies, so it must stay at
// zero; a WARNING is a rule existing code still breaks, counted per rule in lint-baseline.json,
// and `npm run check:lint` fails if any rule's count goes up.
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  globalIgnores([
    'node_modules/*',
    '.expo/*',
    'dist/*',
    'ios/*',
    'android/*',
    'vendor/*',
    'store-assets/*', // one-off Node scripts for store artwork, not app code
    // Browser-page sources, not app modules: build.mjs (still linted) joins them into one script with
    // page globals (THREE, scene) for the Solar Day WebView. Guarded by solar-scene-generated.test.ts.
    'scripts/solar-scene/*.js',
    '**/graphify-out/*',
    '**/*.generated.ts',
    '.claude/*',
  ]),
  {
    rules: {
      // The typecheck resolves the '@/' alias and every import; this rule cannot see the alias.
      'import/no-unresolved': 'off',
      // JSX text in React Native is not HTML. Entity handling is guarded by
      // __tests__/entity-in-js-string-guard.test.ts (AGENTS.md section 29).
      'react/no-unescaped-entities': 'off',

      // Real bug classes: the repo has none today, so they are errors and stay that way.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/static-components': 'error', // a component declared inside another remounts every render

      // Checks the repo already breaks in places: warnings, counted per rule in lint-baseline.json.
      'react-hooks/exhaustive-deps': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/purity': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: false }], // a swallowed error hides failures (AGENTS.md section 18)
      'no-console': ['warn', { allow: ['warn', 'error'] }],

      // A font family's index requires every weight, and all of them are then packed into the build
      // (AGENTS.md section 39). lib/appFonts.ts imports one weight per path.
      'no-restricted-imports': ['error', {
        patterns: [{
          regex: '^@expo-google-fonts/[^/]+$',
          message: "This packs every weight of the family into the build. Import '@expo-google-fonts/<family>/<weight>' in lib/appFonts.ts (AGENTS.md section 39).",
        }],
      }],
    },
  },
  {
    // PanchangData.masaName is the Sun's month and samvatName counts the sixty-year cycle wrongly, so neither is
    // read anywhere in the app. Show the month with lib/lunarMonthLabel (AGENTS.md section 51).
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}', 'hooks/**/*.{ts,tsx}', 'lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error',
        {
          selector: 'MemberExpression[property.name=/^(masaName|samvatName)$/]',
          message: 'Never show these engine fields. Use lunarMonthLabel() for the month (AGENTS.md section 51).',
        },
        {
          selector: 'ObjectPattern > Property[key.name=/^(masaName|samvatName)$/]',
          message: 'Never show these engine fields. Use lunarMonthLabel() for the month (AGENTS.md section 51).',
        },
        // A position request has no time limit of its own, so a direct call can leave a spinner up for good.
        {
          selector: 'MemberExpression[property.name="getCurrentPositionAsync"]',
          message: 'Read the position with requireDevicePosition() from lib/locationSync, which gives up after a limit (AGENTS.md section 62).',
        },
        // The assistant's name on screen is Dharma Mitra. The internal icon id 'ai-guide' (with a hyphen) is not shown and is fine.
        {
          selector: 'Literal[value=/\\bAI guide\\b/i], JSXText[value=/\\bAI guide\\b/i], TemplateElement[value.raw=/\\bAI guide\\b/i]',
          message: 'Say "Dharma Mitra", never "AI Guide" (AGENTS.md section 67).',
        },
        // Retired brand lines. The one source is the backend's docs/marketing/BRAND_MESSAGING.md.
        {
          selector: 'Literal[value=/(daily|shoonaya) spiritual sanctuary|sacred sanctuary for|modern doorway|spiritual companion|\\bad-free\\b|zero ads/i], JSXText[value=/(daily|shoonaya) spiritual sanctuary|sacred sanctuary for|modern doorway|spiritual companion|\\bad-free\\b|zero ads/i], TemplateElement[value.raw=/(daily|shoonaya) spiritual sanctuary|sacred sanctuary for|modern doorway|spiritual companion|\\bad-free\\b|zero ads/i]',
          message: 'A retired brand line. Use lib/brand.ts (AGENTS.md section 69).',
        },
      ],
    },
  },
  {
    // The TypeScript plugin is only loaded for TypeScript files by Expo's config.
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/array-type': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
]);
