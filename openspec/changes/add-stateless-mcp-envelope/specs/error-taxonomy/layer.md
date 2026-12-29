---
id: error.taxonomy.layer
kind: intent
statement: "IF a tool fails on a domain condition, THEN the envelope SHALL carry an error code from the shared taxonomy."
---

## Constraints

| id | kind | expr | traces_to |
|----|------|------|-----------|
| code_closed | invariant | `code ∈ {NOT_FOUND, INVALID_INPUT, SOURCE_UNAVAILABLE, STALE_DATASET, PAGINATION_OUT_OF_RANGE, ENVELOPE_INVALID}` | [[error.taxonomy.layer]] |
| retryable_sound | invariant | `code ∈ {NOT_FOUND, INVALID_INPUT} implies retryable == false; code == SOURCE_UNAVAILABLE implies retryable == true` | [[error.taxonomy.layer]] |
| domain_error_emitted | effect | `error.taxonomy.layer.domain_error_emitted(code, retryable)` | [[error.taxonomy.layer]] |

## Model

### States

- `invoked`
- `answered`
- `domain_failed` (emits: `[[error.taxonomy.layer.domain_error_emitted]]`)

### Transitions

| id | from | to | guard |
|----|------|----|-------|
| answer_ok | invoked | answered | [[error.taxonomy.layer.code_closed]] |
| answer_fail | invoked | domain_failed | [[error.taxonomy.layer.code_closed]] |

## Properties

| id | kind | derives_from | generator | predicate |
|----|------|--------------|-----------|-----------|
| p_codes | unit | [[error.taxonomy.layer.code_closed]] | `todo()` | `emitted code is a registry member` |
| p_retry | unit | [[error.taxonomy.layer.retryable_sound]] | `todo()` | `retryable matches the code's declared class` |
| p_emit | unit | [[error.taxonomy.layer.domain_error_emitted]] | `todo()` | `error envelope names code and retryable` |

