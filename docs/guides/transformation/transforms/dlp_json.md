---
description: "Walk a JSON body and redact every field whose key is in the active DLP redact list using the dlp_json transform in Speedscale, with support for root objects, root arrays, nested arrays, and gzipped payloads."
sidebar_position: 11
---

# dlp_json

The `dlp_json` transform walks a JSON document and redacts the value of every field whose **key** is in the active DLP redact list. The redacted value follows the same `REDACTED-<hash>` or `REDACTED-<category>-<hash>` shape as [`dlp_field`](./dlp_field.md), but the decision of *whether* to redact a given field is policy-driven: it comes from the DLP configuration loaded by the generator, responder, analyzer, or forwarder, not from the transform's local config.

Unlike `dlp_field`, `dlp_json` does **not** redact every value the chain hands it. It only redacts fields whose key name is in the configured redact list. Fields with non-blocked keys keep their values. The redact list is the rule's **Mask fields by name** list (`redactlist`), matched the same way: whole key names, ignoring case. See [Creating DLP Rules](/guides/dlp/creating-rules/) for how to populate it.

- **Transform type name (config/API):** `dlp_json`
- **Shorthand format:** `dlp_json()`

## Quick Start

```json
"type": "dlp_json",
"config": {}
```

```
req_body() → dlp_json()
```

The entire request body is walked. Any field whose key matches an entry in the active DLP redact list — say `userId`, `email`, `ssn` — has its value replaced with a `REDACTED-<category>-<hash>` token. Other fields are left alone.

## How It Works

`dlp_json` runs entirely in the first phase. The second phase is a no-op.

1. **Decompress if needed.** Gzipped bodies are decompressed before traversal and re-compressed after, so a gzipped response can be redacted in place without an upstream decompression step.
2. **Parse the JSON.** The body is parsed once. The traversal handles three root shapes:
   - **Object** at the root — walked as a single map.
   - **Array** at the root — each element is walked recursively (so an array of objects, an array of arrays of objects, etc. all work).
   - **Non-structured** at the root (a bare string, number, boolean, `null`, or an unparseable body) — passes through unchanged.
3. **Walk every key/value.** At each level, for each key:
   - If the key is in the DLP redact list, the value is sent through the same redaction logic as [`dlp_field`](./dlp_field.md) — category detection, deterministic hashing, output as `REDACTED-<category>-<hash>`.
   - If the value is itself a nested object or array, the walk recurses into it before deciding.
4. **Re-serialize.** An object or array body is always written back re-serialized, even when nothing was redacted: keys are sorted, whitespace is removed, and `<`, `>` and `&` are escaped as `\u003c`, `\u003e` and `\u0026`. The values themselves, including large integers, are kept. If the input was gzipped, the output is re-compressed.

### Root-Array Handling

The traversal correctly handles bodies whose root is a JSON array — including:

| Shape | Example | Behavior |
|---|---|---|
| Flat array of objects | `[{"userId":"u1"},{"userId":"u2"}]` | Each object's blocked keys are redacted. |
| Nested arrays at root | `[[{"userId":"u1"}],[{"userId":"u2"}]]` | Recursion descends through the array nesting. |
| Array of objects with nested objects | `[{"info":{"userId":"u1"}}]` | Nested object's blocked keys are redacted. |
| Array of objects with nested arrays | `[{"items":[{"userId":"u1"}]}]` | Nested array elements are walked. |
| Mixed primitives and objects | `[{"userId":"u1"}, "plain", 42]` | Objects are walked; primitives pass through unchanged. |

### Pass-Through Inputs

These bodies come back byte-for-byte unchanged:

- Primitive roots: `42`, `"hello"`, `true`, `null`.
- Non-JSON bodies: `this is not json`, empty bytes.

An object or array body whose keys are all outside the redact list keeps every value, but it is still re-serialized (see step 4). `{"b": 1, "a": "<x>"}` comes back as `{"a":"\u003cx\u003e","b":1}`. If a downstream consumer compares bodies byte for byte, place `dlp_json` only on bodies that need it.

### Key-Based, Not Value-Based

`dlp_json` decides by **key**. A field named `email` whose value is a UUID will still be redacted (and categorized by value). A field named `comment` whose value is an email will **not** be redacted, because `comment` isn't in the redact list. For value-based scanning, see [Related Transforms](#related-transforms).

## Configuration

```json
"type": "dlp_json"
```

`dlp_json` has no local configuration. All behavior is driven by the active DLP configuration on the generator, responder, analyzer, or forwarder running the chain.

| Source | What it controls |
|---|---|
| DLP redact list | Which key names trigger redaction. Configured on the service running the chain. |
| DLP pattern discovery | Whether the `<category>` portion appears in `REDACTED-<category>-<hash>`. |

See [Configuring DLP](/guides/dlp/) for the full configuration surface.

## Examples

### Example 1: Redact a body of mixed sensitive fields

Redact list: `email, ssn, creditCard, userId`. Pattern discovery is on.

Before:

```json
{
  "user": {
    "id": "4E216B8D-E6CE-4FC6-B566-D44ACB6642F4",
    "profile": {
      "email": "john.doe@example.com"
    }
  },
  "payment": {
    "creditCard": "4111111111111111",
    "identity": {
      "ssn": "123-45-6789"
    }
  }
}
```

After (the body is written back compact, with keys sorted; it is shown indented here):

```json
{
  "payment": {
    "creditCard": "REDACTED-CREDIT_CARD-9bbef19476623ca56c17",
    "identity": {
      "ssn": "REDACTED-SSN-01a54629efb952287e55"
    }
  },
  "user": {
    "id": "4E216B8D-E6CE-4FC6-B566-D44ACB6642F4",
    "profile": {
      "email": "REDACTED-EMAIL-836f82db99121b348101"
    }
  }
}
```

Note that `user.id` is **not** redacted: `id` isn't in the redact list. To also catch it, add `id` (or change the upstream payload to use `userId`).

### Example 2: Root-array body

Redact list: `userId`.

Before:

```json
[
  {"userId": "u1", "name": "Alice"},
  {"userId": "u2", "name": "Bob"}
]
```

After:

```json
[
  {"name": "Alice", "userId": "REDACTED-UNRECOGNIZED-bb82030dbc2bcaba32a9"},
  {"name": "Bob", "userId": "REDACTED-UNRECOGNIZED-6ca202c88e549dff68c0"}
]
```

### Example 3: Gzipped body

```
res_body() → dlp_json()
```

If the response body is gzipped, `dlp_json` decompresses, walks, redacts, and re-compresses. The output remains a gzipped JSON body the SUT or replay consumer can read directly.

## Common Misconceptions

1. **"`dlp_json` redacts based on the value's content."**
   No. It decides by **key**. A credit-card-shaped value in a non-blocked field stays in the clear. Use a separate pass with value-based scanning if that matters.

2. **"It walks every key automatically."**
   It walks every key, but only redacts the ones in the active DLP redact list. Without a populated redact list, the body passes through unchanged.

3. **"Root-array bodies aren't supported."**
   They are. The traversal handles object roots, array roots, nested arrays, and mixed-primitive arrays correctly.

4. **"Gzipped bodies need a manual decompress step before `dlp_json`."**
   They don't. The transform handles gzip transparently — input goes in compressed, output comes out compressed.

5. **"The local config can override the redact list."**
   There is no local config. All behavior comes from the DLP configuration of the service running the chain.

6. **"`dlp_json` is the same as `dlp_field` on a JSON body."**
   No. `dlp_field` redacts whatever the chain extracts unconditionally. `dlp_json` walks the whole body and redacts only fields whose keys match the policy.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Error: `dlp redactor is missing` | The chain is running in a context with no DLP engine attached | Run inside the generator, responder, analyzer, or forwarder where the DLP engine is initialized |
| Body unchanged after the transform | The redact list is empty, or none of the body's keys match | Confirm the active DLP configuration's redact list contains the keys you expect |
| Root-array body unchanged in older versions | Pre-S-11046 versions parsed only object roots | Upgrade — root-array support was added in S-11046 |
| Gzipped body comes back uncompressed | Output is re-compressed only if the **input** was compressed | Confirm the input was gzipped (`Content-Encoding: gzip`); if it wasn't, no re-compression is expected |
| A specific field with a sensitive value isn't redacted | The field's key isn't in the redact list (decision is key-based, not value-based) | Add the key to the redact list, or use a value-based scrub upstream |
| Want to redact only one field unconditionally | Wrong transform | Use [`dlp_field`](./dlp_field.md) |

## Related Transforms

- [`dlp_field`](./dlp_field.md) — unconditionally redacts a single extracted token, no redact list consulted. Use for per-field policy you want to express directly in the chain.
- [`scrub`](./scrub.md) — substring-replace a specific extracted value across the body. Use for match-rate scrubbing, not policy-driven redaction.
- [`scrub_date`](./scrub_date.md) — neutralizes date-shaped values in the body. Complementary to `dlp_json` when timestamps need to disappear from signature matching.
- [Configuring DLP](/guides/dlp/) — full reference for the redact list, pattern catalog, and discovery settings that govern `dlp_json`.

## Advanced Notes

- The traversal handles root-object, root-array, nested-array, and mixed-primitive cases. Pre-S-11046, root-array bodies were silently skipped; the current implementation walks them correctly. The root-array test suite (`TestDLPJsonRootArray`) exercises flat arrays of objects, arrays of objects with nested objects, arrays of objects with nested arrays, nested arrays at the root, and mixed primitive/object arrays.
- Non-structured roots (primitives and non-JSON bytes) pass through byte-for-byte unchanged. Object and array roots are always re-serialized.
- Run `dlp_json` on a whole body, as in the examples above. Do not point a [`json_path`](./json_path.md) step at an object or array and follow it with `dlp_json`: `json_path` writes an object or array back as a JSON string, so the subtree would turn into one escaped string.
- Unlike `dlp_field`, `dlp_json` does not itself mark the RRPair as modified by DLP, and the data tokens it produces are not recorded on the RRPair.
- Gzip round-tripping is automatic. The body is decompressed before walking and re-compressed after. A redacted gzipped body comes back as a valid gzip stream the SUT can decode.
- The transform does not require the recorded response to be present in the action file.
- The redacted token depends only on the value (the hash is unsalted), so the same input value produces the same redacted token across runs and configurations; only the category depends on pattern discovery. This preserves cross-field relationships within a single RRPair and across the replay session.
