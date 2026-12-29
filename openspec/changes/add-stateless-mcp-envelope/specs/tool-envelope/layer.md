---
id: tool.envelope.layer
kind: intent
statement: "WHEN a tool returns, THE envelope SHALL validate provenance and shape before the response reaches the client."
---

## Constraints

| id | kind | expr | traces_to |
|----|------|------|-----------|
| prov_complete | invariant | `status == "verified" implies source != null` | [[tool.envelope.layer]] |
| shape_exclusive | invariant | `ok == true xor ok == false` | [[tool.envelope.layer]] |
| envelope_invalid | effect | `tool.envelope.layer.envelope_invalid(reason)` | [[tool.envelope.layer]] |

## Model

### States

- `received`
- `accepted`
- `validation_failed` (emits: `[[tool.envelope.layer.envelope_invalid]]`)

### Transitions

| id | from | to | guard |
|----|------|----|-------|
| validate_ok | received | accepted | [[tool.envelope.layer.prov_complete]] |
| validate_fail | received | validation_failed | [[tool.envelope.layer.prov_complete]] |

## Properties

| id | kind | derives_from | generator | predicate |
|----|------|--------------|-----------|-----------|
| p_prov | unit | [[tool.envelope.layer.prov_complete]] | `todo()` | `status=="verified" ⇒ source present` |
| p_shape | unit | [[tool.envelope.layer.shape_exclusive]] | `todo()` | `success and error shapes never coexist` |
| p_fallback | unit | [[tool.envelope.layer.envelope_invalid]] | `todo()` | `fallback payload carries ENVELOPE_INVALID and not the failing envelope` |

