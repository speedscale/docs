---
description: "Extract a JSON value by path with the json_path transform in Speedscale, let downstream transforms rewrite it, then re-insert the new value at the same location with type preservation."
sidebar_position: 13
---

# JSON Path transform (json_path)

:::info Where the path starts
The path starts inside whatever the previous step produced, never at `http.`. After a **Response Body** source, the card number in `{"CreditCardOnFile":{"CardNumber":"4111..."}}` is `CreditCardOnFile.CardNumber`. A path such as `http.res.bodyBase64.CreditCardOnFile.CardNumber` belongs to the [RRPair field (full record)](../extractors/json_path.md) source. In this step it finds nothing, and with the default `create=true` the step then adds a new `http` object to the body and leaves the real field unchanged. (Inside a DLP rule, a step before **DLP Redact Field** or **DLP Redact JSON Document** always runs with `create=false`, so it changes nothing instead.)
:::

The `json_path` transform extracts a value from a JSON document using a JSONPath expression and acts as a window onto that value for the rest of the chain. Downstream transforms see only the extracted scalar; when they're done, `json_path` writes the new value back into the same location of the original document, preserving JSON types where possible.

It is the most common entry point for transforms that operate on JSON bodies — almost every chain that touches a JSON field starts with `req_body()` or `res_body()` followed by `json_path`.

- **Transform type name (config/API):** `json_path`
- **Shorthand format:** `json_path(path=..., create=..., type=...)`
- **Path syntax:** [gjson path syntax](https://github.com/tidwall/gjson#path-syntax). Not all features of every JSONPath spec are supported — when in doubt, test against the gjson playground.

## Quick Start

Extract a simple field:

```json
"type": "json_path",
"config": {
    "path": "client_secret"
}
```

Extract a nested field, then replace it with a random value:

```
req_body() → json_path(path="user.id") → rand_string(pattern="[0-9]{8}")
```

The chain extracts `user.id`, hands the value to `rand_string`, then writes the new digits back into `user.id` in the original body.

## How It Works

The transform runs in two phases as a bookend around the rest of the chain.

1. **First phase** — parse the JSON document, look up the configured `path`, and return the value at that path as a plain scalar so downstream transforms see just the inner value. The original document bytes are remembered for re-insertion.
2. **Second phase** — take whatever the downstream chain produced, coerce it to a JSON-compatible type matching the original value's type (see [Type Preservation](#type-preservation)), and write it back into the original document at the same path.

```
input:  {"foo": {"bar": "baz"}}
        └─ 1st phase, path="foo.bar": extracted = "baz", remembered = full body
        └─ downstream transforms see "baz" and produce, say, "bam"
        └─ 2nd phase: writes "bam" back into foo.bar
output: {"foo": {"bar": "bam"}}
```

### Path Syntax

Paths follow gjson's syntax. The most common forms:

| Form | Example | Meaning |
|---|---|---|
| Dot path | `foo.bar` | Nested object access. |
| Array index | `product.0` | Element 0 of an array. |
| Array wildcard | `Payments.#.ClientId`, `#.travelers.#.name` | Every element of an array, at any depth. See [Array Wildcards](#array-wildcards). |

For advanced features (filters, queries, modifiers), consult the [gjson path syntax docs](https://github.com/tidwall/gjson#path-syntax). Not every feature there round-trips cleanly through re-insertion, so stick to dot/index paths and `#` wildcards for production chains.

### Type Preservation

Re-insertion tries to keep the JSON type of the original value. The downstream chain produces text bytes; unless `type` is set, the transform coerces those bytes back to the original JSON type:

| Original type | Coercion of the new value |
|---|---|
| String | Used as-is (written as a JSON string). |
| Number | Parsed as float. If parsing fails, the field is written as `0` rather than changing the field's JSON type. |
| Boolean | Parsed as bool. If parsing fails, the new value is written as a JSON string. |
| Null | The new value is guessed: bool first, then int, then float, then string. |
| JSON object/array | Written as a JSON **string** holding the new value: `{"user":{"email":"a@b.c"}}` becomes `{"user":"{\"email\":\"...\"}"}`. Select a single field instead of a whole object or array. The exception is an array of strings selected without `#`, which is written back as an array. |

The fallback to `0` for unparseable numbers is intentional: it keeps the document's shape valid even if a downstream chain emitted nonsense for a numeric field. To write a `REDACTED-` token or other text into a numeric field instead, set `type` to `string`.

#### Setting the type

`type` fixes the JSON type of the value written back, whatever the original type was:

| `type` | Written as |
|---|---|
| `string` | A JSON string. Use this to mask a numeric ID with `dlp_field`: `{"accountId":123456}` becomes `{"accountId":"REDACTED-..."}` instead of `0`. |
| `number` | A JSON number. The step fails if the new value is not a number. |
| `boolean` | `true` or `false`. The step fails if the new value is neither. |

### Array Wildcards

`#` selects every element of an array, at the root or at any depth: `Payments.#.ClientId` reads the `ClientId` of every payment. `gjson` reads such a path, but `sjson` cannot write to it, so `json_path` expands it on write-back and writes the downstream value into every concrete index. Without this expansion the body would be corrupted.

```
input:  [{"travelers":[{"name":"a"},{"name":"b"}]},{"travelers":[{"name":"c"}]}]
path:   #.travelers.#.name
new:    "*"
output: [{"travelers":[{"name":"*"},{"name":"*"}]},{"travelers":[{"name":"*"}]}]
```

The same applies inside an object: `{"Payments":[{"ClientId":"a"},{"ClientId":"b"}]}` with `Payments.#.ClientId` and `"*"` becomes `{"Payments":[{"ClientId":"*"},{"ClientId":"*"}]}`.

Every element receives the **same** new value. The downstream chain sees all the matched values together as one JSON array, so `dlp_field` after a `#` path produces one hash for the whole array, and distinct IDs become identical. To keep them distinct, mask the field by name in a DLP rule.

### Missing Paths

What happens when the path doesn't exist depends on `create`:

| `create` | Path missing — first phase | Path missing — second phase |
|---|---|---|
| `true` (default) | Returns an empty token so downstream transforms don't see `nil`. | Treats the downstream output as the new value and inserts it at the path, creating the necessary structure. |
| `false` | Returns the original token with a "path value not found" error; the chain stops working on this token. | Returns the original document unchanged. |

A key that `create` adds has no original type, so it is written as a JSON string unless `type` says otherwise. Set `type` when the receiving API expects a number or a boolean in a field the recorded request left out.

Use `create=false` when you want to *only* operate on documents that already have the field — useful when the same chain runs on heterogeneous traffic.

## Configuration

```json
"type": "json_path",
"config": {
    "path": "<gjson path>",
    "create": "<boolean>",
    "type": "<string|number|boolean, optional>"
}
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `path` | **Yes** | — | The gjson path to the value. Missing config fails chain initialization. |
| `create` | No | `true` | If the path is missing, create it at insert time. Set to `false` to skip transformation when the field is not present. In a DLP rule, steps before a DLP redaction step always run with `false`. |
| `type` | No | the original value's type | Write the new value as a `string`, `number` or `boolean`. Other values fail chain initialization. See [Setting the type](#setting-the-type). |

`path` supports `${{...}}` variable substitution, resolved at runtime against the variable cache. This lets one chain target a dynamically chosen field.

## Examples

### Example 1: Mask a field

```
req_body() → json_path(path="client_secret", create=false) → dlp_field()
```

- Input: `{"client_id":"...","client_secret":"<long>"}`
- Output: `{"client_id":"...","client_secret":"REDACTED-<hash>"}`
- Input without the field: `{"client_id":"..."}` stays unchanged, because `create=false` skips documents that do not have the path.

`dlp_field` needs a DLP redactor, so run this chain in a DLP rule; see [Creating DLP Rules](../../dlp/creating-rules.md). Leave **Create if missing** (`create`) on only when the chain should add the field.

### Example 2: Numeric field type preservation

```
req_body() → json_path(path="user.age") → constant(value="30")
```

- Input: `{"user":{"age":22}}`
- Output: `{"user":{"age":30}}` — written as a JSON number, not the string `"30"`.

### Example 3: Create a missing field

```
req_body() → json_path(path="foo.bar") → constant(value="bam")
```

- Input: `{}`
- Output: `{"foo":{"bar":"bam"}}` — `create=true` (the default) builds the nesting.

### Example 3a: Create a missing field as a number

```
req_body() → json_path(path="temperature", type="number") → constant(new="0")
```

- Input: `{"model":"example"}`
- Output: `{"model":"example","temperature":0}`. Without `type`, the new key would be written as the string `"0"`.

### Example 4: Array wildcard

```
req_body() → json_path(path="#.travelers.#.name") → constant(value="*")
```

- Input: `[{"travelers":[{"name":"a"},{"name":"b"}]},{"travelers":[{"name":"c"}]}]`
- Output: `[{"travelers":[{"name":"*"},{"name":"*"}]},{"travelers":[{"name":"*"}]}]`

### Example 5: JSON-inside-JSON (nested json_path chains)

Some payloads embed a JSON string as the value of an outer JSON field. Stack two `json_path` transforms to drill through:

```
req_body()
  → json_path(path="operations.0.eventDefinition.payload")   # extract the inner JSON string
  → json_path(path="additionInfo.SLAEventID")                # extract a field from it
  → constant(value="*")
```

- Input:
  ```
  {"operations":[{"eventDefinition":{"payload":"{\"additionInfo\":{\"SLAEventID\":\"goal:c7d...\"}}"}}]}
  ```
- Output:
  ```
  {"operations":[{"eventDefinition":{"payload":"{\"additionInfo\":{\"SLAEventID\":\"*\"}}"}}]}
  ```

The inner `json_path` operates on the string yielded by the outer one; both re-insert in reverse order on the way back up.

## Common Misconceptions

1. **"`json_path` only extracts."**
   It also re-inserts. The chain's tail produces a new value, and `json_path` writes it back at the same path on the way out.

2. **"It writes everything as a string."**
   No. The original JSON type is preserved on re-insertion when possible: number stays number, bool stays bool, null is guessed. Objects and arrays are the exception: they are written back as strings. Set `type` to choose the type yourself.

3. **"It supports full JSONPath spec (RFC 9535) including filters, recursive descent, slicing."**
   The path syntax is gjson's, which is similar but not identical. Recursive descent (`..`) and complex filter expressions may not round-trip through re-insertion. Use `json_selector` for recursive matching by key/value.

4. **"`create=true` means the chain always succeeds."**
   It means missing paths get created on insert. The downstream chain still has to produce a value worth inserting. If it produces an empty string, you get an empty value at the path.

5. **"Setting a field to non-numeric text on a number field fails the chain."**
   It doesn't fail — it writes `0` to preserve the JSON type. If you need the chain to halt instead, validate upstream or use `create=false` and a more specific path.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Chain init: `missing parameter path` | `path` not set | Add `"path": "..."` |
| Token unchanged, "path value not found" warning | The path doesn't exist in the input document and `create=false` | Expected for a masking chain on traffic without the field. Set `create=true` only when the chain should add the field; otherwise fix the path |
| Numeric field becomes `0` | Downstream produced non-numeric text, such as a `REDACTED-` token, for a number field | Set `type` to `string`, or make the upstream transform produce numeric text |
| An object or array became an escaped string | The path selected a whole object or array | Select the individual field inside it |
| A field the chain added is a string where the API expects a number or boolean | The key was missing from the body, so there was no original type to keep | Set `type` to `number` or `boolean` |
| Output JSON has the new value but different formatting (whitespace, key order) | `sjson` rewrites the document on insert | This is expected; downstream consumers should parse JSON, not match byte-for-byte |
| Only the first array element changed | The path names one index, such as `Payments.0.ClientId` | Use `#`, such as `Payments.#.ClientId`; the transform expands it across all indices |
| Path with advanced gjson features doesn't round-trip | `sjson` doesn't support all `gjson` features for writes | Use a simpler path, or switch to [`json_selector`](./json_selector.md) for recursive matching |

## Related Transforms

- [`json_selector`](./json_selector.md) — match by key/value with optional recursion, useful when the exact path varies between requests.
- [`xml_path`](./xml_path.md) — the XML counterpart, using XPath.
- [`regex`](./regex.md) — same two-phase extract/re-insert pattern, but pattern-based rather than JSON-aware.
- [`smart_replace`](./smart_replace.md) — combine with `json_path` to propagate a value extracted from one field across the entire RRPair.

## Advanced Notes

- The transform does not require recorded response data.
- The original document bytes are copied at extract time, so the downstream chain may mutate the extracted token without disturbing the document used for re-insertion.
- gjson's path syntax is well-documented; sjson's *write* support is narrower. If you write an advanced path and the re-insertion mangles the document, fall back to a simpler dot path or use `json_selector`.
- `path` is re-resolved on both the first and second phases against the variable cache, so a `${{var:...}}` reference picks up whichever value is current at each phase.
