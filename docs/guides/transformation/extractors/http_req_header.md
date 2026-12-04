---
description: "Extract HTTP headers from requests using the http_req_header function in Speedscale to enhance your API testing and traffic replay capabilities"
sidebar_position: 5
---

# http_req_header

### Purpose

**http_req_header** extracts an HTTP header from the request portion of the RRPair.

### Usage

```json
"type": "http_req_header",
"config": {
    "name": "<header>",
    "index": 0,
    "required": false,
    "deleteIfEmpty": true
}
```

- **name** - the name of the HTTP header to extract. An exact match is tried first; if there is none, the header is found ignoring case, and the new value is written back under the recorded spelling.
- **index** - (optional) which value to use when the header appears more than once. (zero indexed, defaults to 0)
- **required** - (optional, defaults to `false`) when `true`, a request without the header fails the chain instead of passing an empty value to the next step.
- **deleteIfEmpty** - (optional, defaults to `true`) when the chain produces an empty value and the header has a single value, remove the header instead of writing an empty one.

If the header does not exist and **required** is `false`, the chain continues with an empty value and the header is created on write-back. In a DLP rule chain with a **DLP Redact Field** or **DLP Redact JSON Document** step, header extractors always run with **required** set, so masking never adds a header the request did not carry.

### Example

```json
"type": "http_req_header",
"config": {
    "name": "Authorization"
}
```
