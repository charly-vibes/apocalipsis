---
id: versioned.datasets.layer
kind: intent
statement: "WHEN a dataset is loaded, THE loader SHALL return the manifest-published sha256 as its dataset_version."
---

## Constraints

| id | kind | expr | traces_to |
|----|------|------|-----------|
| pin_match | invariant | `pinned == null implies serve; pinned != null implies pinned == dataset_version` | [[versioned.datasets.layer]] |
| fetch_once | invariant | `origin fetches per isolate per dataset <= 1` | [[versioned.datasets.layer]] |
| stale_dataset | effect | `versioned.datasets.layer.stale_dataset(pinned, served)` | [[versioned.datasets.layer]] |

## Model

### States

- `load_requested`
- `content_served`
- `pin_failed` (emits: `[[versioned.datasets.layer.stale_dataset]]`)

### Transitions

| id | from | to | guard |
|----|------|----|-------|
| load_ok | load_requested | content_served | [[versioned.datasets.layer.pin_match]] |
| load_stale | load_requested | pin_failed | [[versioned.datasets.layer.pin_match]] |

## Properties

| id | kind | derives_from | generator | predicate |
|----|------|--------------|-----------|-----------|
| p_pin | unit | [[versioned.datasets.layer.pin_match]] | `todo()` | `stale pin yields STALE_DATASET, matching pin yields content` |
| p_once | unit | [[versioned.datasets.layer.fetch_once]] | `todo()` | `concurrent loads share one origin fetch` |
| p_stale | unit | [[versioned.datasets.layer.stale_dataset]] | `todo()` | `stale emission names pinned and served versions` |

