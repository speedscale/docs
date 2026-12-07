---
description: "Extract HTTP headers from response portions using the http_res_header function in Speedscale, including options for handling multiple headers."
sidebar_position: 8
---

# http_res_header

### Purpose

**http_res_header** extracts an HTTP header from the response portion of the RRPair.

### Usage

```json
"type": "http_res_header",
"config": {
    "name": "<header>",
    "index": 0
}
```

- **name** - the name of the HTTP header to extract. It matches the header in any case, since recordings keep header names as sent (lowercase over HTTP/2), and the new value is written back under the recorded spelling.
- **index** - (optional) which value to use when the header appears more than once. (zero indexed, defaults to 0)
- **required** - (optional, defaults to `false`) when `true`, a response without the header fails the chain instead of passing an empty value to the next step.
- **deleteIfEmpty** - (optional, defaults to `true`) when the chain produces an empty value and the header has a single value, remove the header instead of writing an empty one.

If the header does not exist and **required** is `false`, the chain continues with an empty value and the header is created on write-back. In a DLP rule chain with a **DLP Redact Field** or **DLP Redact JSON Document** step, header extractors always run with **required** set, so masking never adds a header the response did not carry.

### Example

```json
"type": "http_res_header",
"config": {
    "name": "Content-Type"
}
```
