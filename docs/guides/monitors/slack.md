---
title: Send alerts to Slack
description: "Post Speedscale traffic monitor alerts to a Slack channel with an incoming webhook: create the webhook, add the connection, and see what each message shows."
sidebar_position: 5
---

# Send alerts to Slack

A Slack connection posts a message to one Slack channel for each alert, each re-send and each resolve of a [traffic monitor](../../concepts/traffic-monitors.md).

The connection uses a Slack incoming webhook. No Slack app from Speedscale is installed in your workspace.

## Set up the connection

You need the Admin role in Speedscale and permission to add an incoming webhook to your Slack workspace.

1. In Slack, create an incoming webhook for the channel that should receive the alerts. Slack's guide is [Sending messages using incoming webhooks](https://api.slack.com/messaging/webhooks).
2. Copy the webhook URL. It starts with `https://hooks.slack.com/services/`.
3. In Speedscale, open **Settings > Connections** and click **Add connection**.
4. Choose **Slack** as the tool and enter a name. Naming the channel in it helps whoever picks connections for a monitor.
5. Paste the **Incoming webhook URL**.
6. Click **Check connection**. The alert is sent at once. Confirm the message arrives in the channel, then click **Send recovery**. See [Check a connection](./connections.md#check-a-connection).
7. Click **Save**, then add the connection to a monitor under **Send alerts to**.

The webhook URL is a secret: anyone who has it can post to the channel. Speedscale shows only its host once it is saved.

One connection posts to one channel. To post to another channel, add a connection with that channel's webhook.

## What the channel receives

| Speedscale sends | The channel gets |
| --- | --- |
| An alert opens | A message titled with the monitor and the services in breach, such as `Errors in 200 responses: checkout in breach` |
| An open alert is sent again | A new message, titled `... still in breach` |
| The alert resolves | A new message, titled `Recovered: <monitor name>` |

Each one is a new message in the channel. An incoming webhook cannot reply in a thread or edit a message it posted earlier.

A message for an alert shows, from top to bottom:

| Part | What it shows |
| --- | --- |
| Title | The monitor's name and the services in breach |
| Summary | The counts and the window, such as "12 of 1800 requests matched in 1 of 2 services, in the 5 minutes to 2026-03-03 14:05 UTC." |
| Services | One field for each service in breach with its count, such as "12 of 1800". Up to 10 services, then "and 2 more services" |
| New items | For a new-surface monitor, a list for each service of the endpoints and outbound hosts that are new, with the time each was first seen |
| Example requests | Up to three matching requests: the service, the request's id and its trace id when it carried one |
| Links | **Monitor**, **Alert** and, when there is one, **Evidence snapshot**: pages of the Speedscale dashboard |

A resolve shows the title, one line that says no service is in breach and when the alert opened, and the links.

## What is posted to the webhook

The body is JSON with two fields.

| Field | Value |
| --- | --- |
| `text` | The alert's title. Slack shows it in notifications and to screen readers |
| `blocks` | The message as [Block Kit](https://api.slack.com/block-kit) blocks: a `header` block with the title, then `section` blocks for the parts above |

Names of monitors and services are escaped, so a name with `<`, `>` or `&` in it is shown as text and never read as Slack markup.

## Other messages on the same connection

| Message | Title |
| --- | --- |
| A [connection check](./connections.md#check-a-connection) and its recovery | `Speedscale connection check: <connection name>` and `Speedscale connection check recovered: <connection name>` |
| A monitor stopped being checked | `Monitor cannot run: <monitor name>`, with the reason |
| That monitor is checked again | `Monitor runs again: <monitor name>` |

## Delivery

Slack accepts a message with a `200` answer. Speedscale tries each message up to three times, a second or two apart, when Slack cannot be reached or answers `408`, `429` or `5xx`. Any other answer is not tried again: `404` or `410` usually means the webhook was removed in Slack, and `403` that it may no longer post to the channel. See [When a notification is not delivered](./connections.md#when-a-notification-is-not-delivered).
