# Tasks — add-stateless-mcp-envelope

## 1. Scaffold the library (RED first)

- [ ] 1.1 Extend the pre-scaffolded package (package.json + eslint flat config + typescript/typescript-eslint devDeps already present; `npm run lint` green) with vitest + zod dep and a failing placeholder test importing `src/core/envelope` — RED
- [ ] 1.2 Make the import resolve with empty module stubs exporting nothing — GREEN for scaffold, still RED for envelope

## 2. Provenance + envelope schemas (`src/core/envelope`)

- [ ] 2.1 RED: `provenanceSchema` rejects `{status:"verified"}` without `source` (test: missing-source cannot claim verified) — implement refine rule — GREEN
- [ ] 2.2 RED: `envelopeSuccessSchema` accepts `{ok:true, result, provenance, meta}` and rejects bare payloads; `envelopeErrorSchema` accepts `{ok:false, error, provenance}` — implement both + derived TS types — GREEN
- [ ] 2.3 RED: `outputSchemaFor(toolName)` emits JSON Schema matching the envelope for MCP structured output — implement via zod-to-json-schema derivation — GREEN
- [ ] 2.4 RED: `withItemEcho(items, provenance)` stamps `dataset_version` on every list item — implement — GREEN

## 3. Validation-failure fallback (`src/core/envelope`)

- [ ] 3.1 RED: `validateEnvelope()` on a schema-violating envelope returns failure instead of the envelope — implement — GREEN
- [ ] 3.2 RED: `envelopeInvalidFallback(reason)` produces protocol-level error payload `{code:"ENVELOPE_INVALID"}` (JSON-RPC -32603 shape) and never contains the failing envelope — implement — GREEN

## 4. Error taxonomy (`src/core/errors`)

- [ ] 4.1 RED: taxonomy registry exports exactly the six code constants; enumerating it shows no mutation/consent codes — implement registry — GREEN
- [ ] 4.2 RED: `errorOf()` maps fetch failure → `SOURCE_UNAVAILABLE` (retryable), timeout → `SOURCE_UNAVAILABLE` (retryable), input schema violation → `INVALID_INPUT`; unmapped exception rethrows — implement mapping — GREEN
- [ ] 4.3 RED: domain failure helper `domainError(code, message)` emits `{ok:false, error, provenance}` shape per `tool-envelope` spec — implement — GREEN

## 5. Conformance groundwork + tidy

- [ ] 5.1 RED: pure-function assertion set for this change's scenarios (missing-source, invalid-envelope fallback, echo presence, code mapping) exported from `src/core/envelope` test kit — implement as fixtures — GREEN
- [ ] 5.2 Wire espectacular contracts: `ah scenario new` for every scenario in `specs/tool-envelope` + `specs/error-taxonomy`, each contract's `[[tests]]` referencing the matching vitest test from tasks 2–4; `ah check` overlay clean before archive
- [ ] 5.3 Refactor pass: dedupe schema derivation, tighten exports; all tests stay green; build produces typed entry points `src/core/envelope`, `src/core/errors`
