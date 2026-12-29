// Purpose: ESLint flat config — the repo's lint gate for TypeScript sources.
// Responsibilities: type-aware-ish recommended rules; ignores build artifacts.
// Rationale: lint discipline from the first source file (issue-review EXEC-004;
// anti-goal enforcement point for consumer-facing surfaces).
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
