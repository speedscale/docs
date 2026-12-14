---
title: Send alerts to PagerDuty
description: "Page from Speedscale traffic monitor alerts with PagerDuty: set up an Events API v2 integration and a connection, and see the event each alert, re-send and resolve sends, with its dedup key and custom details."
sidebar_position: 4
---

# Send alerts to PagerDuty

A PagerDuty connection opens an incident on a PagerDuty service when a [traffic monitor](../../concepts/traffic-monitors.md) alerts, and resolves it when the monitor recovers.

Who is paged, and how, is decided in PagerDuty by the service's escalation policy.

## Set up the connection

You need the Admin role in Speedscale and permission to add an integration to the PagerDuty service.

1. In PagerDuty, open the service that should receive the alerts, or create one.
2. On the service's **Integrations** tab, add an integration and choose **Events API V2**.
3. Copy the **Integration Key**. It is 32 letters and digits.
4. In Speedscale, open **Settings > Connections** and click **Add connection**.
5. Choose **PagerDuty** as the tool and enter a name. Naming the PagerDuty service in it helps whoever picks connections for a monitor.
6. Choose the **Service region**: **US** unless your PagerDuty account is in the EU service region.
7. Paste the **Integration key**.
8. Click **Check connection**. The alert is sent at once. This opens a real incident and pages whoever is on call for the service. Confirm the page arrives, then click **Send recovery**. See [Check a connection](./connections.md#check-a-connection).
9. Click **Save**, then add the connection to a monitor under **Send alerts to**.

One connection sends to one PagerDuty service. To page different teams, add a connection for each service and give each monitor the right one.

## What PagerDuty receives

Each event is posted to the Events API v2: `https://events.pagerduty.com/v2/enqueue`, or `https://events.eu.pagerduty.com/v2/enqueue` for the EU service region.

| Speedscale sends | PagerDuty event | What PagerDuty does |
| --- | --- | --- |
| An alert opens | `trigger` | Opens an incident |
| An open alert is sent again | `trigger` with the same `dedup_key` | Adds the event to the open incident. No second incident |
| The alert resolves | `resolve` with the same `dedup_key` | Resolves the incident |

| Field | Value |
| --- | --- |
| `routing_key` | The connection's integration key |
| `dedup_key` | `ss:<tenant id>:<monitor id>`. The same for every event of a monitor, so one monitor has one open incident |
| `event_action` | `trigger` or `resolve` |
| `client` | `Speedscale` |
| `payload.summary` | The alert's title, such as `Errors in 200 responses: checkout in breach`. At most 1,024 characters |
| `payload.source` | The monitor's name |
| `payload.severity` | `error` |
| `payload.timestamp` | When the alert opened or was sent again |
| `payload.custom_details` | The alert's facts as data. See below |
| `links` | **Monitor**, **Alert** and, when there is one, **Evidence snapshot**: pages of the Speedscale dashboard |

A resolve carries the `routing_key`, the `dedup_key` and the `event_action` only.

### Custom details

| Detail | Value |
| --- | --- |
| `message` | The alert in plain text: the counts, the rule, one line for each service in breach, and the example requests |
| `event` | `trigger` or `renotify` |
| `alert_id`, `monitor_id`, `monitor_type` | Which alert of which monitor |
| `matches`, `total` | Matching requests and all requests, added up over the services in breach |
| `services` | One entry for each service in breach: `service`, `cluster`, `namespace`, `matches` and `total`. For a new-surface monitor, also `new_items` |
| `services_in_scope` | How many services the monitor covered |
| `window_start`, `window_end` | The span the counts cover |
| `examples` | Up to three matching requests: `service`, `rrpair` and `trace_id` |

### Example

An alert for one service in breach:

```json
{
  "routing_key": "<integration key>",
  "dedup_key": "ss:9b2f6c1e-3d4a-4f7b-8c21-5a6e7d8f9012:0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
  "event_action": "trigger",
  "client": "Speedscale",
  "payload": {
    "summary": "Errors in 200 responses: checkout in breach",
    "source": "Errors in 200 responses",
    "severity": "error",
    "timestamp": "2026-03-03T14:07:10Z",
    "custom_details": {
      "message": "12 of 1800 requests matched in 1 of 2 services, in the 5 minutes to 2026-03-03 14:05 UTC.\nA service is in breach above 10 matching requests.\n- checkout (prod-east/shop): 12 of 1800\nExample requests:\n- checkout 6f1c2a9e-8f0b-4c58-9a41-2f6d1c0e7b11 trace 4bf92f3577b34da6a3ce929d0e0e4736",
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
  },
  "links": [
    {
      "href": "https://app.speedscale.com/monitors/0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60",
      "text": "Monitor"
    },
    {
      "href": "https://app.speedscale.com/monitors/0c7d3e52-1a9b-4e6f-b3c8-7d2e1f4a5b60?alert=5e8a1b2c-7d4f-4a3e-9c6b-1f2e3d4c5b6a",
      "text": "Alert"
    },
    {
      "href": "https://app.speedscale.com/snapshots/a3d9e7f1-2b4c-4d6e-8f10-9a8b7c6d5e4f",
      "text": "Evidence snapshot"
    }
  ]
}
```

## What an incident looks like over time

- One monitor has one open incident, however many of its services are in breach. The incident's title names the services in breach when it opened.
- With **Send an open alert again** set, each re-send adds an event to the incident with the services in breach at that time. Whether a re-send pages again is up to your PagerDuty settings.
- When the monitor recovers, the incident resolves. An incident someone resolved by hand opens again on the next re-send if the monitor is still in breach.
- Pausing or deleting the monitor resolves its incident.

## Other events on the same connection

| Event | How to tell it apart |
| --- | --- |
| A [connection check](./connections.md#check-a-connection). It opens an incident titled `Speedscale connection check: <connection name>` at severity `error` | `connection_check: true` in the custom details |
| **Monitor cannot run**, sent once when a monitor stops being checked, at severity `warning`. It resolves when the monitor runs again | `monitor_error: true` in the custom details |

To keep connection checks from paging, add an event rule in PagerDuty that matches `custom_details.connection_check`. Leave it out while you are setting up, so the check shows you a real page.

The **Monitor cannot run** incident has its own `dedup_key`, `ss:<tenant id>:<monitor id>:error`, so it opens and resolves apart from the monitor's alerts.

## Delivery

PagerDuty accepts an event with a `202` answer. Speedscale tries each event up to three times, a second or two apart, when PagerDuty cannot be reached or answers `408`, `429` or `5xx`. Any other answer, such as `400` for a key PagerDuty does not know, is not tried again. See [When a notification is not delivered](./connections.md#when-a-notification-is-not-delivered).
