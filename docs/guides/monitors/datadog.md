---
title: Send alerts to Datadog
description: "Send Speedscale traffic monitor alerts to Datadog as events: set up the connection with an API key and site, and see the event fields, tags and status each alert, re-send and resolve carries."
sidebar_position: 3
---

# Send alerts to Datadog

A Datadog connection posts one event to your Datadog organization for each alert, each re-send and each resolve of a [traffic monitor](../../concepts/traffic-monitors.md).

Routing stays in Datadog. Build an event monitor on the tags below and use the notification rules you already have.

:::note
This page is about alerts from traffic monitors. To stream captured traffic and traces to Datadog, see the [Datadog export integration](../integrations/export/datadog.md).
:::

## Set up the connection

You need the Admin role in Speedscale and an API key of the Datadog organization.

1. In Datadog, open **Organization Settings > API Keys** and create a key for Speedscale, or copy an existing one. An API key is enough. An application key is not needed.
2. In Speedscale, open **Settings > Connections** and click **Add connection**.
3. Choose **Datadog** as the tool and enter a name.
4. Choose your **Datadog site**. It is the domain you sign in to Datadog on, without `app.`.
5. Paste the **API key**.
6. Click **Check connection**, then **Send alert**. Find the event in Datadog, then click **Send recovery**. See [Check a connection](./connections.md#check-a-connection).
7. Click **Save**, then add the connection to a monitor under **Send alerts to**.

The sites a connection can send to:

| Site | Value |
| --- | --- |
| US1 | `datadoghq.com` |
| US3 | `us3.datadoghq.com` |
| US5 | `us5.datadoghq.com` |
| EU1 | `datadoghq.eu` |
| AP1 | `ap1.datadoghq.com` |
| AP2 | `ap2.datadoghq.com` |
| UK1 | `uk1.datadoghq.com` |
| US1-FED | `ddog-gov.com` |
| US2-FED | `us2.ddog-gov.com` |

## What Datadog receives

Each event is posted to the Events API v2 intake of your site, `https://event-management-intake.<site>/api/v2/events`, with the category `alert`.

| Event field | Value |
| --- | --- |
| `title` | The alert's title, such as `Errors in 200 responses: checkout in breach`. At most 500 characters |
| `message` | The alert in plain text: the counts, the rule, one line for each service in breach, and the example requests. At most 4,000 characters |
| `aggregation_key` | `ss:<tenant id>:<monitor id>`. It is the same for every event of a monitor, so Datadog groups a resolve with its alert |
| `attributes.status` | `error` for an alert and a re-send, `ok` for a resolve |
| `timestamp` | When the alert opened, was sent again or resolved |
| `tags` | See [Tags](#tags) |
| `attributes.links` | **Monitor**, **Alert** and, when there is one, **Evidence snapshot**: pages of the Speedscale dashboard |
| `attributes.custom` | The alert's facts as data. See [Custom attributes](#custom-attributes) |

### Tags

| Tag | Value |
| --- | --- |
| `source:speedscale` | On every event |
| `service:<name>` | One for each service in breach |
| `kube_cluster_name:<cluster>` | One for each cluster a service in breach runs in |
| `kube_namespace:<namespace>` | One for each namespace a service in breach runs in |
| `speedscale_monitor:<monitor id>` | The monitor |
| `speedscale_type:<type>` | `payload_rule` or `new_surface` |
| `speedscale_event:<event>` | `trigger`, `renotify` or `resolve` |

A re-send has the status `error` like the alert itself. Tell them apart with `speedscale_event`.

### Custom attributes

| Attribute | Value |
| --- | --- |
| `event` | `trigger`, `renotify` or `resolve` |
| `alert_id`, `monitor_id`, `monitor_type` | Which alert of which monitor |
| `matches`, `total` | Matching requests and all requests, added up over the services in breach |
| `services` | One entry for each service in breach: `service`, `cluster`, `namespace`, `matches` and `total`. For a new-surface monitor, also `new_items` |
| `services_in_scope` | How many services the monitor covered |
| `window_start`, `window_end` | The span the counts cover |
| `examples` | Up to three matching requests: `service`, `rrpair` and `trace_id` |

`trace_id` is the request's W3C or B3 trace id when it carried one, so you can find the same request in your traces.

### Example

An alert for one service in breach:

```json
{
  "data": {
    "type": "event",
    "attributes": {
      "title": "Errors in 200 responses: checkout in breach",
      "message": "12 of 1800 requests matched in 1 of 2 services, in the 5 minutes to 2026-03-03 14:05 UTC.\nA service is in breach above 10 matching requests.\n- checkout (prod-east/shop): 12 of 1800\nExample requests:\n- checkout 6f1c2a9e-8f0b-4c58-9a41-2f6d1c0e7b11 trace 4bf92f3577b34da6a3ce929d0e0e4736",
      "category": "alert",
      "integration_id": "custom-events",
      "aggregation_key": "ss:9b2f6c1e-3d4a-4f7b-8c21-5a6e7d8f9012:0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
      "timestamp": "2026-03-03T14:07:10Z",
      "tags": [
        "source:speedscale",
        "service:checkout",
        "kube_cluster_name:prod-east",
        "kube_namespace:shop",
        "speedscale_monitor:0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
        "speedscale_type:payload_rule",
        "speedscale_event:trigger"
      ],
      "attributes": {
        "status": "error",
        "links": [
          {
            "category": "dashboard",
            "title": "Monitor",
            "url": "https://app.speedscale.com/monitors/0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60"
          },
          {
            "category": "dashboard",
            "title": "Alert",
            "url": "https://app.speedscale.com/monitors/0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60?alert=5e8a1b2c-7d4f-4a3e-9c6b-1f2e3d4c5b6a"
          },
          {
            "category": "dashboard",
            "title": "Evidence snapshot",
            "url": "https://app.speedscale.com/snapshots/a3d9e7f1-2b4c-4d6e-8f10-9a8b7c6d5e4f"
          }
        ],
        "custom": {
          "event": "trigger",
          "alert_id": "5e8a1b2c-7d4f-4a3e-9c6b-1f2e3d4c5b6a",
          "monitor_id": "0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
          "monitor_type": "payload_rule",
          "matches": 12,
          "total": 1800,
          "services": [
            {
              "service": "checkout",
              "cluster": "prod-east",
              "namespace": "shop",
              "matches": 12,
              "total": 1800
            }
          ],
          "services_in_scope": 2,
          "window_start": "2026-03-03T14:00:00Z",
          "window_end": "2026-03-03T14:05:00Z",
          "examples": [
            {
              "service": "checkout",
              "rrpair": "6f1c2a9e-8f0b-4c58-9a41-2f6d1c0e7b11",
              "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736"
            }
          ]
        }
      }
    }
  }
}
```

## Other events on the same connection

| Event | Status | How to tell it apart |
| --- | --- | --- |
| A [connection check](./connections.md#check-a-connection) | `error`, then `ok` for its recovery | The tag `speedscale_connection_check:true`, and `connection_check: true` in the custom attributes |
| **Monitor cannot run**, sent once when a monitor stops being checked | `warn` | The tag `speedscale_monitor_error:true` |
| **Monitor runs again**, sent when that clears | `ok` | The tag `speedscale_monitor_error:true` |

A connection check has a real status, so a Datadog monitor built on Speedscale events fires on it. Add `-speedscale_connection_check:true` to that monitor's query to leave checks out.

The two monitor notices share the aggregation key `ss:<tenant id>:<monitor id>:error`, which is not the key of the monitor's alerts.

## Page from an alert

To page someone from Datadog, create an event monitor in Datadog that matches the events you care about, for example:

```text
source:speedscale speedscale_event:trigger service:checkout -speedscale_connection_check:true
```

Send its notification to the team or the on-call rotation that owns the service.

## Delivery

Datadog accepts an event with a `2xx` answer. Speedscale tries each event up to three times, a second or two apart, when Datadog cannot be reached or answers `408`, `429` or `5xx`. Any other answer, such as `403` for a key that is not valid, is not tried again. See [When a notification is not delivered](./connections.md#when-a-notification-is-not-delivered).

Datadog refuses events older than 18 hours. An event that is sent later than 17 hours after it happened goes out without its timestamp, so Datadog stamps it with the time it arrives.
