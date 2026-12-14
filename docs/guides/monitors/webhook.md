---
title: Send alerts to a webhook
description: "Send Speedscale traffic monitor alerts to your own https endpoint: set up the webhook connection, then the reference for the alert JSON, the X-Speedscale-Signature-256 header and how to verify it, and the retry behaviour."
sidebar_position: 6
---

# Send alerts to a webhook

A webhook connection posts each alert, re-send and resolve of a [traffic monitor](../../concepts/traffic-monitors.md) to an https URL of yours as JSON.

Use it for a tool Speedscale has no connection for, or to run your own automation when a monitor alerts. The body has one schema for every event, and it is the same alert the other tools are built from.

## Set up the connection

You need the Admin role in Speedscale and an endpoint that:

- is reachable from the internet over https, at a public address
- accepts a `POST` with a JSON body
- answers with a `2xx` status within 10 seconds

Then:

1. In Speedscale, open **Settings > Connections** and click **Add connection**.
2. Choose **Webhook** as the tool and enter a name.
3. Enter the **URL**. It must be an https URL without a user name or password in it.
4. Optional: enter a **Signing secret**. With one, every request carries a signature your endpoint can verify. See [Verify the signature](#verify-the-signature).
5. Optional: add **Request headers**, such as an `Authorization` header your endpoint expects. Up to 10.
6. Click **Check connection**. The alert is sent at once. Confirm the request arrives at your endpoint, then click **Send recovery**. See [Check a connection](./connections.md#check-a-connection).
7. Click **Save**, then add the connection to a monitor under **Send alerts to**.

The URL, the signing secret and the header values are secrets. Once saved, Speedscale shows only the URL's host, the header names and whether the connection is signed.

Things to know when you edit the connection later:

- Leave the URL or the signing secret empty to keep the saved one.
- A new URL drops the saved headers unless you enter them again, so a saved credential is never sent to another host.

## The request

| Part | Value |
| --- | --- |
| Method | `POST` |
| `Content-Type` | `application/json` |
| `User-Agent` | `Speedscale` |
| `X-Speedscale-Signature-256` | `sha256=` and the signature of the body. Only when the connection has a signing secret |
| Your headers | The request headers set on the connection |
| Body | The [alert JSON](#the-alert-json) |

These headers are set by Speedscale and cannot be replaced with a request header of your own: `Connection`, `Content-Length`, `Content-Type`, `Host`, `Transfer-Encoding`, `User-Agent` and `X-Speedscale-Signature-256`.

## The alert JSON

An alert for one service in breach:

```json
{
  "version": 1,
  "event": "trigger",
  "dedupe_key": "ss:9b2f6c1e-3d4a-4f7b-8c21-5a6e7d8f9012:0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
  "alert_id": "5e8a1b2c-7d4f-4a3e-9c6b-1f2e3d4c5b6a",
  "title": "Errors in 200 responses: checkout in breach",
  "message": "12 of 1800 requests matched in 1 of 2 services, in the 5 minutes to 2026-03-03 14:05 UTC.\nA service is in breach above 10 matching requests.\n- checkout (prod-east/shop): 12 of 1800\nExample requests:\n- checkout 6f1c2a9e-8f0b-4c58-9a41-2f6d1c0e7b11 trace 4bf92f3577b34da6a3ce929d0e0e4736",
  "monitor": {
    "id": "0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
    "name": "Errors in 200 responses",
    "type": "payload_rule"
  },
  "severity": "error",
  "window": {
    "start": "2026-03-03T14:00:00Z",
    "end": "2026-03-03T14:05:00Z"
  },
  "observed": {
    "matches": 12,
    "total": 1800
  },
  "services": [
    {
      "service": "checkout",
      "cluster": "prod-east",
      "namespace": "shop",
      "state": "breaching",
      "matches": 12,
      "total": 1800
    }
  ],
  "services_in_scope": 2,
  "links": {
    "monitor": "https://app.speedscale.com/monitors/0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
    "alert": "https://app.speedscale.com/monitors/0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60?alert=5e8a1b2c-7d4f-4a3e-9c6b-1f2e3d4c5b6a",
    "snapshot": "https://app.speedscale.com/snapshots/a3d9e7f1-2b4c-4d6e-8f10-9a8b7c6d5e4f"
  },
  "examples": [
    {
      "service": "checkout",
      "rrpair": "6f1c2a9e-8f0b-4c58-9a41-2f6d1c0e7b11",
      "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736"
    }
  ],
  "timestamp": "2026-03-03T14:07:10Z",
  "opened_at": "2026-03-03T14:07:10Z"
}
```

### Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `version` | number | The version of this schema. It is `1` |
| `event` | string | `trigger`, `renotify` or `resolve`. See [Events](#events) |
| `dedupe_key` | string | `ss:<tenant id>:<monitor id>`. The same for every event of a monitor's alerts. Use it to pair a resolve with its trigger |
| `alert_id` | string | The alert. The same for every event of one alert, and new for the monitor's next alert |
| `title` | string | One line, such as `Errors in 200 responses: checkout in breach` |
| `message` | string | The alert in plain text, one fact on each line |
| `monitor` | object | The monitor's `id`, `name` and `type`. The type is `payload_rule` or `new_surface` |
| `severity` | string | `error` for a monitor's alerts. `warning` for a notice that a monitor cannot run |
| `window` | object | The `start` and `end` of the span the counts cover |
| `observed` | object | `matches` and `total`, added up over the services in breach |
| `services` | array | The services in breach. Empty on a resolve after a recovery, and never `null`. A resolve sent because the monitor was paused or deleted lists the services that were still in breach |
| `services_in_scope` | number | How many services the monitor covered |
| `links` | object | Pages of the Speedscale dashboard: `monitor`, `alert` and `snapshot`, the alert's evidence snapshot. A link that does not apply is left out |
| `examples` | array | Up to three requests that matched. Left out when there is none |
| `timestamp` | string | When this event happened |
| `opened_at` | string | When the alert opened |
| `connection_check` | boolean | `true` only on a [connection check](#connection-checks) |
| `monitor_error` | boolean | `true` only on a notice that a [monitor cannot run](#monitor-cannot-run) |

Times are UTC in RFC 3339 form.

Each entry of `services`:

| Field | Type | Meaning |
| --- | --- | --- |
| `service` | string | The service's name |
| `cluster`, `namespace` | string | Where it runs. Left out when not known |
| `state` | string | `breaching` |
| `matches` | number | The service's matching requests in the window. For a new-surface monitor, how many endpoints and outbound hosts are new |
| `total` | number | All of the service's requests in the window |
| `new_items` | array | New-surface monitors only: up to 20 new items, oldest first. Each has a `kind` of `endpoint` or `outbound_host`, the `item` such as `GET /orders/{id}` or `api.example.com:443`, and `first_seen` |

Each entry of `examples`:

| Field | Type | Meaning |
| --- | --- | --- |
| `service` | string | The service the request belongs to |
| `rrpair` | string | The id of the captured request in Speedscale |
| `trace_id` | string | The request's W3C or B3 trace id. Left out when the request carried none |

Fields may be added to this schema without a change of `version`. Ignore fields your endpoint does not know.

### Events

| `event` | Sent when | Title |
| --- | --- | --- |
| `trigger` | An alert opens | `<monitor>: <service> in breach` |
| `renotify` | An open alert is sent again: on the monitor's re-send interval, or at once when a new-surface monitor sees a further new item | `<monitor>: <service> still in breach` |
| `resolve` | No service is in breach over a whole window, or the monitor was paused or deleted | `Recovered: <monitor>` |

The title names one service, two services joined by "and", or a count such as "3 services". A new-surface monitor's titles read `<monitor>: <service> uses something new` and `Nothing new: <monitor>`.

A resolve sent because the monitor was paused or deleted says so in its `message`, and says that its services were not checked again. Do not read it as a recovery.

A service that goes into breach or leaves it while the alert is open sends no event of its own. The next `renotify` lists the services in breach at that time.

### Connection checks

A [connection check](./connections.md#check-a-connection) posts the same schema with `"connection_check": true`.

```json
{
  "version": 1,
  "event": "trigger",
  "dedupe_key": "ss:9b2f6c1e-3d4a-4f7b-8c21-5a6e7d8f9012:connection:3f6a9c1d2b7e4a50",
  "title": "Speedscale connection check: Ops webhook",
  "message": "Speedscale sent this alert to check the connection \"Ops webhook\", requested by ada@example.com. It is delivered the way a monitor's alert is, but no monitor is in breach. Send the recovery from Speedscale to close it, or close it here.",
  "monitor": {
    "name": "Speedscale connection check",
    "type": "connection_check"
  },
  "severity": "error",
  "observed": {
    "matches": 0,
    "total": 0
  },
  "services": [],
  "services_in_scope": 0,
  "links": {},
  "timestamp": "2026-03-03T14:07:10Z",
  "connection_check": true
}
```

Its recovery has the event `resolve` and the same `dedupe_key`. If your endpoint pages someone or opens a ticket, decide what it does when `connection_check` is `true`.

### Monitor cannot run

When a monitor stops being checked, for example because its filter now covers more than 20 services, its connections are told once. The notice has `"monitor_error": true`, the event `trigger`, the severity `warning`, the title `Monitor cannot run: <monitor>` and the reason in its `message`. Its `services` are empty.

When the monitor is checked again, a `resolve` titled `Monitor runs again: <monitor>` follows. Both carry the dedupe key `ss:<tenant id>:<monitor id>:error`, which is not the key of the monitor's alerts.

## Verify the signature

With a signing secret on the connection, each request carries:

```text
X-Speedscale-Signature-256: sha256=<signature>
```

The signature is the HMAC-SHA256 of the request body, keyed with the signing secret, in lowercase hex. To verify a request:

1. Read the body as the raw bytes that arrived. Do not parse the JSON and serialize it again first.
2. Compute the HMAC-SHA256 of those bytes with your signing secret.
3. Compare `sha256=` plus the hex of your result with the header, using a constant-time comparison.
4. Refuse the request, for example with `401`, when they differ or the header is missing.

```python
import hashlib
import hmac


def verified(secret: str, body: bytes, header: str) -> bool:
    expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header or "")
```

```go
func verified(secret string, body []byte, header string) bool {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	expected := "sha256=" + hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(header))
}
```

```javascript
const crypto = require("node:crypto");

function verified(secret, body, header) {
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(header || "");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
```

The signature covers the body only. It carries no timestamp of its own, so to refuse old requests compare the body's `timestamp` with your clock after the signature has passed.

To change the secret, enter a new **Signing secret** on the connection. Requests are signed with the new secret from the next one on.

## Retries

Your endpoint has accepted a request when it answers with a `2xx` status within 10 seconds.

| Your endpoint | What Speedscale does |
| --- | --- |
| Answers `2xx` | Records the notification as delivered |
| Cannot be reached, or does not answer within 10 seconds | Tries again |
| Answers `408`, `429` or `5xx` | Tries again |
| Answers any other `4xx` | Does not try again |
| Answers with a redirect | Does not follow it and does not try again |

A request is tried up to three times: about 1 second after the first try, then about 2 seconds after the second. A `Retry-After` header on your answer is honoured up to 10 seconds.

If the third try fails, the notification is recorded as not delivered. The newest notification of the alert is then sent again once a minute, three tries each time, for up to an hour. Notifications that were replaced by a newer one in the meantime are not sent.

What this means for your endpoint:

- **Expect the same event more than once.** A request your endpoint handled but answered too slowly is sent again with the same body. Recognize a repeat by its `alert_id`, `event` and `timestamp`.
- **Answer fast.** Accept the request, answer `2xx`, and do slow work afterwards.
- **A resolve can arrive without its trigger.** When a `trigger` was never accepted and the alert has resolved since, only the `resolve` is sent again.
- **Private addresses are refused.** A URL that resolves to a private, loopback or link-local address is not called.

The outcome of each notification is in the alert's history on the monitor's page, with the HTTP status, the number of tries and the start of your endpoint's answer.
