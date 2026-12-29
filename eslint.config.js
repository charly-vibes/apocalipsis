// Purpose: ESLint flat config — the repo's lint gate for TypeScript sources.
// Responsibilities: recommended typescript-eslint rules; ignore build artifacts; keep the
// consumer-facing surface lint-clean from the first source file.
// Rationale: lint discipline was an issue-review EXEC-004 finding; this file is the
// enforcement point referenced by the apply tickets' Meter (npm run lint).
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "coverage/", "node_modules/"] },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
);

// Architecture boundary (crystal/fluid): features never import sibling features.
// Interim enforcement while pretender lacks a TS import-capture adapter.
export const featureBoundaryRules = {
  files: ["src/features/**/*.ts"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          { group: ["**/src/features/**"], message: "features may use core + their own subtree, never sibling features (pretender.toml boundary)" },
        ],
      },
    ],
  },
};

export default tseslint.config(
  { ignores: ["dist/", "coverage/", "node_modules/"] },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  featureBoundaryRules,
);
