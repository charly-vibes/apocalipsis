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
