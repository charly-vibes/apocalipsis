# Tasks — add-define-mcp-wrapper

## 1. Wrapper RED (`src/features/mcp-handler`)

- [ ] 1.1 RED: `defineMcp({tools})` returns a handler; listing tools yields exactly the registered names/descriptions/input schemas — implement registry + SDK delegation — GREEN
- [ ] 1.2 RED: statelessness — two handler instances serve independent requests with no shared session state — implement per-request construction — GREEN

## 2. Convention wiring RED

- [ ] 2.1 RED: registered tool's outputSchema derived from envelope schemas (matches `outputSchemaFor`) — implement derivation wiring — GREEN
- [ ] 2.2 RED: envelope-validating interceptor — schema-violating return ⇒ `ENVELOPE_INVALID` protocol fallback, raw payload never reaches client — implement chain — GREEN
- [ ] 2.3 RED: escapee network exception ⇒ taxonomy domain error in envelope; ordering test proves validation failure wins over exception mapping — implement ordered interceptor — GREEN

## 3. Escape hatch + guardrails RED

- [ ] 3.1 RED: official handler exposed and functional when taken directly — implement export — GREEN
- [ ] 3.2 RED: LOC guardrail test — wrapper source < 200 LOC excluding tests/types — implement as unit test — GREEN

## 4. Tidy

- [ ] 4.1 Refactor: confine all SDK imports to `features/mcp-handler`; green build; core verified SDK-free (import-lint check)
- [ ] 4.2 Wire espectacular contracts: `ah scenario new` for every scenario in `specs/mcp-handler-binding`, contracts referencing the matching vitest tests from tasks 1–3; `ah check` overlay clean before archive
