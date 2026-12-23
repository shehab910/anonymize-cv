import js from "@eslint/js"
import eslintReact from "@eslint-react/eslint-plugin"
import pluginQuery from "@tanstack/eslint-plugin-query"
import pluginRouter from "@tanstack/eslint-plugin-router"
import betterTailwind from "eslint-plugin-better-tailwindcss"
import jsxA11y from "eslint-plugin-jsx-a11y"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import shadcn from "eslint-plugin-shadcn"
import { defineConfig, globalIgnores } from "eslint/config"
import globals from "globals"
import tseslint from "typescript-eslint"

export default defineConfig([
  globalIgnores([
    "dist",
    "coverage",
    "playwright-report",
    "test-results",
    "src/routeTree.gen.ts",
  ]),

  // Everything: JS + type-aware TypeScript. Every .ts/.tsx file belongs to one
  // of the tsconfig project references (app / node / test); stray JS config
  // files go through the project service's default project.
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["*.js"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      // `_`-prefixed names and rest-sibling omissions are intentional.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
      // TanStack Router loaders throw redirect() and notFound() by design.
      "@typescript-eslint/only-throw-error": [
        "error",
        {
          allow: [
            {
              from: "package",
              package: "@tanstack/router-core",
              name: ["Redirect", "NotFoundError"],
            },
          ],
        },
      ],
      // Numbers in template literals are fine; keep the rest of the rule.
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true },
      ],
    },
  },

  // Plain JS files (eslint.config.js): no type information worth checking.
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  // Node-side config files and tests.
  {
    files: ["*.config.ts", "tests/**/*.ts"],
    languageOptions: { globals: globals.node },
  },

  // Browser app.
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [
      eslintReact.configs["recommended-type-checked"],
      reactHooks.configs.flat["recommended-latest"],
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
      shadcn.configs["base-recommended"],
      pluginRouter.configs["flat/recommended"],
      pluginQuery.configs["flat/recommended"],
      betterTailwind.configs.recommended,
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.worker },
    },
    settings: {
      "better-tailwindcss": {
        entryPoint: "src/index.css",
        callees: ["cn", "cva"],
      },
    },
    rules: {
      // Prettier (printWidth 80) owns line wrapping; this rule fights it.
      "better-tailwindcss/enforce-consistent-line-wrapping": "off",
      // TanStack Router route files export `Route` next to components.
      "react-refresh/only-export-components": [
        "error",
        { allowExportNames: ["Route"] },
      ],
    },
  },

  // Route files: TanStack Router's autoCodeSplitting moves the route component
  // out of the `Route` module, so fast refresh is not affected.
  {
    files: ["src/routes/**/*.tsx"],
    rules: { "react-refresh/only-export-components": "off" },
  },

  // Generated shadcn components (src/components/ui): linted, so real bugs and
  // a11y issues still surface, but rules that fight the generator's output are
  // relaxed so `shadcn add` can re-generate files without hand edits:
  // - they export variant helpers (buttonVariants, ...) next to components;
  // - class strings/order are whatever upstream ships;
  // - upstream's defensive/stylistic TypeScript and generic wrapper components
  //   (a <label> without its control, a click-to-focus addon) that a11y rules
  //   cannot see through.
  {
    files: ["src/components/ui/**/*.tsx"],
    rules: {
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/no-unnecessary-condition": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/no-useless-default-assignment": "off",
      "@eslint-react/no-array-index-key": "off",
      "@eslint-react/no-leaked-conditional-rendering": "off",
      "jsx-a11y/label-has-associated-control": "off",
      "jsx-a11y/click-events-have-key-events": "off",
      "jsx-a11y/no-noninteractive-element-interactions": "off",
      "react-refresh/only-export-components": "off",
      "better-tailwindcss/enforce-consistent-class-order": "off",
      "better-tailwindcss/enforce-canonical-classes": "off",
      "better-tailwindcss/no-unknown-classes": "off",
      "better-tailwindcss/no-conflicting-classes": "off",
      "better-tailwindcss/no-duplicate-classes": "off",
      "better-tailwindcss/no-unnecessary-whitespace": "off",
    },
  },
])
