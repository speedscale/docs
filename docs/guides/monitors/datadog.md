---
title: Send alerts to Datadog
description: "Send Speedscale traffic monitor alerts to Datadog as events: create the API key, add and check the connection, build a Datadog event monitor on the tags, and see the fields each alert, re-send and resolve carries."
sidebar_position: 3
---

# Send alerts to Datadog

A Datadog connection posts one event to your Datadog organization for each alert, each re-send and each resolve of a [traffic monitor](../../concepts/traffic-monitors.md).

Routing stays in Datadog. Build an event monitor on the tags below and use the notification rules you already have.

:::note
This page is about alerts from traffic monitors. To stream captured traffic and traces to Datadog, see the [Datadog export integration](../integrations/export/datadog.md).
:::

## Set up the connection

The setup has six steps: create an API key, find your Datadog site, add the connection, check it, save it, and send a monitor's alerts to it.

You need the Admin role in Speedscale and a Datadog user who can create API keys. Sending a monitor's alerts to the connection takes the Developer role or above.

### 1. Create an API key in Datadog

1. In Datadog, open **Organization Settings** and click the **API Keys** tab.
2. Click **New Key**.
3. Enter a name that says what the key is for, such as `speedscale-traffic-monitors`.
4. Click **Create API key** and copy the key.

An API key is enough. An application key is not needed.

Use a key of its own for Speedscale. You can then revoke it without touching your Datadog Agents.

### 2. Find your Datadog site

The site is the domain you sign in to Datadog on, without `app.`.

| You sign in at | Site | Datadog calls it |
| --- | --- | --- |
| `app.datadoghq.com` | `datadoghq.com` | US1 |
| `us3.datadoghq.com` | `us3.datadoghq.com` | US3 |
| `us5.datadoghq.com` | `us5.datadoghq.com` | US5 |
| `app.datadoghq.eu` | `datadoghq.eu` | EU1 |
| `ap1.datadoghq.com` | `ap1.datadoghq.com` | AP1 |
| `ap2.datadoghq.com` | `ap2.datadoghq.com` | AP2 |
| `uk1.datadoghq.com` | `uk1.datadoghq.com` | UK1 |
| `app.ddog-gov.com` | `ddog-gov.com` | US1-FED |
| `us2.ddog-gov.com` | `us2.ddog-gov.com` | US2-FED |

An API key only works on the site of its own organization. A key sent to another site is refused with `403`.

### 3. Add the connection in Speedscale

1. In Speedscale, open **Settings** and click the **Connections** tab.
2. Click **Add connection**.
3. Choose **Datadog** as the tool. The tool cannot change once the connection is saved.
4. Enter a **Name**, such as `Platform Datadog`. Monitors list the connection by this name.
5. Choose your **Datadog site** from step 2.
6. Paste the **API key** from step 1.

![The Add connection dialog with Datadog chosen: the name Platform Datadog, the site datadoghq.com and an API key, with Check connection next to Save](./images/datadog-connection-add.png)

Do not save yet. Check the connection first.

### 4. Check the connection

A check sends a real alert to Datadog with the settings in the dialog, at the status a monitor in breach uses. A Datadog monitor whose query matches the event fires.

1. Click **Check connection**. The alert is sent at once.
2. Read the answer in the dialog. **Alert accepted** with `HTTP status 202` means Datadog took the event. The text under it is the start of Datadog's answer.
3. In Datadog, open the Events Explorer and search for `speedscale_connection_check:true`. The event is titled `Speedscale connection check: Platform Datadog` and has the status `error`.
4. Back in Speedscale, click **Send recovery**. Datadog gets a second event with the status `ok` and the same aggregation key.

![The Add connection dialog after Check connection: Alert accepted, HTTP status 202 and the start of Datadog's answer, with Send recovery under it](./images/datadog-connection-checked.png)

If the alert is not accepted:

| The dialog says | What to change |
| --- | --- |
| **Alert not accepted** with `HTTP status 403` | The API key is not valid on that site. Check the site against the table in step 2, and that the key was copied whole and has not been revoked |
| **Alert not accepted** with `HTTP status 429` or a `5xx` status | Datadog is limiting or failing requests. Wait a minute and click **Check connection** again |
| **The tool could not be reached** | Speedscale got no answer from Datadog. Try again, and check the Datadog status page for your site |

If the alert is accepted and you cannot find the event, check that you are signed in to the organization the key belongs to and that the time range of the Events Explorer includes the last few minutes.

See [Check a connection](./connections.md#check-a-connection) for what else a check does.

### 5. Save the connection

Click **Save**. The connection is listed with its site. The API key is never shown again.

![The Connections tab listing Platform Datadog with the tool Datadog, the site datadoghq.com, and Check, Edit and Delete on its row](./images/datadog-connections-list.png)

To check a saved connection again, click **Check** on its row, then **Send alert** and **Send recovery**.

To replace the key later, click **Edit**, paste the new key and save. Leave the field empty to keep the saved key.

### 6. Send a monitor's alerts to the connection

1. Open **Monitors** and click **New monitor**, or open a monitor and click **Edit**.
2. Under **Send alerts to**, choose `Platform Datadog`. A monitor can send to up to 10 connections.
3. Click **Create monitor** or **Save**.

![The New monitor form with Platform Datadog chosen under Send alerts to](./images/monitor-form.png)

From then on, the monitor posts an event to Datadog when its alert opens, each time the alert is sent again, and when it resolves. The alert's history on the monitor's page shows whether Datadog accepted each one.

See [Create a traffic monitor](./create-a-monitor.md) for the rest of the form.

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

A connection check has a real status, so a Datadog monitor whose query matches it fires, such as one on `source:speedscale status:error`. Add `-speedscale_connection_check:true` to that monitor's query to leave checks out. A query on `speedscale_event` leaves them out already.

The two monitor notices share the aggregation key `ss:<tenant id>:<monitor id>:error`, which is not the key of the monitor's alerts.

## Page from an alert

Speedscale posts events. Who is paged is decided by a Datadog event monitor that you build on them.

1. In Datadog, open **Monitors > New Monitor** and choose **Event**.
2. Under **Define the search query**, enter a query on the [tags](#tags). For alerts of the `checkout` service:

   ```text
   speedscale_event:(trigger OR renotify) service:checkout
   ```

3. Leave the monitor on the count of events. Under **Set alert conditions**, trigger when the count is **above or equal to** `1` over the last 15 minutes.
4. Under **Configure notifications & automations**, write the message and notify the team or the on-call rotation that owns the service. `{{event.title}}` is the alert's title and `{{event.text}}` is its text.
5. Save the monitor.

More queries:

| To match | Use |
| --- | --- |
| Alerts of one Speedscale monitor | `speedscale_event:(trigger OR renotify) speedscale_monitor:<monitor id>`. The id is the last part of the monitor page's address |
| Alerts of one type | `speedscale_event:(trigger OR renotify) speedscale_type:payload_rule`, or `speedscale_type:new_surface` |
| Alerts from a cluster or a namespace | `speedscale_event:(trigger OR renotify) kube_cluster_name:<cluster>`, or `kube_namespace:<namespace>` |
| A monitor that cannot run | `speedscale_monitor_error:true status:warn` |
| Connection checks | `speedscale_connection_check:true status:error` |

A connection check carries no `speedscale_event` tag, so a query on `speedscale_event` never matches one. To prove the whole path to a person with a check, add checks to the query while you check, then take them out again:

```text
(speedscale_event:(trigger OR renotify) service:checkout) OR speedscale_connection_check:true
```

A Datadog event monitor recovers when its window holds no matching event. It does not wait for the resolve from Speedscale. To keep it alerting for as long as the breach lasts:

- match re-sends as well as the first alert, as the query above does
- in Speedscale, set the monitor's **Send an open alert again** to an interval shorter than the Datadog monitor's window, such as every 10 minutes for a 15-minute window

The Datadog monitor then recovers within one window of the last re-send.

## Delivery

Datadog accepts an event with a `2xx` answer. Speedscale tries each event up to three times, a second or two apart, when Datadog cannot be reached or answers `408`, `429` or `5xx`. Any other answer, such as `403` for a key that is not valid, is not tried again. See [When a notification is not delivered](./connections.md#when-a-notification-is-not-delivered).

Datadog refuses events older than 18 hours. An event that is sent later than 17 hours after it happened goes out without its timestamp, so Datadog stamps it with the time it arrives.
