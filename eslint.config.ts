import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";
import unicorn from "eslint-plugin-unicorn";
import { configs as litConfigs } from "eslint-plugin-lit";

export default defineConfig([
  {
    ignores: ["dist/"],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts}"],
    plugins: { js, tseslint: tseslint.plugin, unicorn },
    extends: ["js/recommended", "tseslint/recommended", "unicorn/recommended"],
    languageOptions: { globals: globals.browser },
    rules: {
      "unicorn/template-indent": [
        "warn",
        {
          indent: 2,
        },
      ],
      "unicorn/name-replacements": [
        "error",
        {
          replacements: {
            // allow vite-env.d.ts file name
            env: false,
          },
        },
      ],
      // toSorted() was added to ES2023
      // current target is ES2022
      "unicorn/no-array-sort": "off",
      // Promise.withResolvers() was added to ES2024
      // current target is ES2022
      "unicorn/prefer-promise-with-resolvers": "off",
      "max-lines": [
        "error",
        {
          max: 400,
          skipBlankLines: true,
          skipComments: true,
        },
      ],
      "tseslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "tseslint/consistent-type-definitions": ["error", "type"],
      "tseslint/consistent-type-imports": [
        "error",
        {
          prefer: "type-imports",
          fixStyle: "inline-type-imports",
        },
      ],
      "tseslint/array-type": ["error", { default: "array" }],
      "tseslint/method-signature-style": ["error", "property"],
      "tseslint/consistent-generic-constructors": ["error", "constructor"],
      eqeqeq: ["error", "always"],
      curly: ["error", "all"],
      "object-shorthand": ["error", "always"],
      "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
      "no-console": ["warn", { allow: ["error", "warn"] }],
      "no-else-return": "error",
      "default-case-last": "error",
      "no-self-compare": "error",
      "no-unreachable-loop": "error",
      "no-param-reassign": "error",
      "no-return-assign": "error",
      "tseslint/no-shadow": "error",
      "tseslint/no-non-null-assertion": "warn",
      "prefer-template": "error",
      "no-useless-return": "error",
      "tseslint/consistent-indexed-object-style": ["error", "record"],
      "tseslint/prefer-function-type": "error",
      "max-depth": ["warn", 3],
    },
  },
  {
    ...litConfigs["flat/recommended"],
    files: ["src/**/*.ts"],
  },
  {
    files: ["**/*.d.ts"],
    rules: {
      "tseslint/consistent-type-definitions": "off",
    },
  },
  {
    files: ["**/*.test.ts"],
    rules: {
      "max-lines": "off",
      "tseslint/consistent-type-assertions": "off",
      "tseslint/no-non-null-assertion": "off",
    },
  },
]);
