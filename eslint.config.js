import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";

const sourceFiles = [
  "src/**/*.{js,jsx}",
  "functions/**/*.js",
  "server/**/*.js",
  "scripts/**/*.mjs",
  "tests/**/*.js",
  "tests/**/*.mjs",
  "playwright.config.mjs",
  "vite.config.js",
];

export default [
  {
    ignores: [
      "node_modules/**",
      "functions/node_modules/**",
      "dist/**",
      "coverage/**",
      "temp/**",
      ".firebase/**",
    ],
  },
  {
    ...js.configs.recommended,
    files: sourceFiles,
    languageOptions: {
      ...js.configs.recommended.languageOptions,
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["src/**/*.{js,jsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // React Compiler diagnostics stay visible while existing screens are migrated.
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/immutability": "warn",
    },
  },
];
