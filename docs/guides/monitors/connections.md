---
title: Connections
description: "Set up the connections Speedscale traffic monitors send alerts to: add a Datadog, PagerDuty, Slack or webhook connection, check it with a real alert, and change or delete it."
sidebar_position: 2
---

# Connections

A connection is your tenant's link to one tool outside Speedscale. [Traffic monitors](../../concepts/traffic-monitors.md) send their alerts through connections.

| Tool | What Speedscale sends | You supply |
| --- | --- | --- |
| [Datadog](./datadog.md) | An event for each alert, re-send and resolve | An API key and your Datadog site |
| [PagerDuty](./pagerduty.md) | An incident that is triggered and resolved | The integration key of an Events API v2 integration |
| [Slack](./slack.md) | A message for each alert, re-send and resolve | An incoming webhook URL |
| [Webhook](./webhook.md) | The alert as JSON, signed if you set a secret | An https URL |

Connections are in **Settings**, on the **Connections** tab. Every role can see them. Only admins can add, change, check or delete one.

![The Connections tab in Settings, listing a Datadog connection and a webhook connection with Check, Edit and Delete on each row](./images/connections-list.png)

## Add a connection

1. Open **Settings > Connections** and click **Add connection**.
2. Choose the **Tool**. It cannot change once the connection is saved.
3. Enter a **Name**. Monitors list the connection by this name, and it must be unique among your connections, whatever the letter case.
4. Enter what the tool needs. The page for each tool lists it.
5. Click **Check connection** to send an alert through the connection before saving. The alert is sent at once. See [Check a connection](#check-a-connection).
6. Click **Save**.

![The Add connection dialog with PagerDuty chosen: a name, the service region and the integration key, with Check connection next to Save](./images/connections-add.png)

A tenant can have up to 50 connections. A name can be up to 100 characters.

## What happens to secrets

An API key, an integration key, a webhook URL, a signing secret and header values are secrets.

- They are kept apart from the connection and are never shown again once saved. The list shows the host of a URL and the names of headers, never the URL or the values.
- When you edit a connection, leave a secret empty to keep the saved one.
- A webhook's saved headers are dropped when you enter a new URL, unless you enter them again. A saved credential is never sent to a host it was not entered for.
- Speedscale never follows a redirect from a tool, so a key is never passed on to another host.
- What a tool answers is shown with any saved secret removed.

## Check a connection

A connection check sends a real alert through the connection. It goes out the way a monitor's alert does, at the severity a monitor in breach uses, and it notifies whoever the tool notifies. It shows that an alert reaches a person, and not only that the tool accepts the key.

1. In the add or edit dialog, click **Check connection**. The alert is sent at once, with the settings in the dialog, saved or not. For a saved connection, click **Check** on its row, then **Send alert**.
2. Read the answer. The dialog shows whether the tool accepted the alert, the HTTP status and the start of the tool's response.
3. Confirm the alert arrived where you expect: the event in Datadog, the incident and the page in PagerDuty, the message in Slack, or the request at your webhook.
4. Click **Send recovery** to close it.

![The check dialog of a saved connection after Send alert: the alert was accepted, with the HTTP status and the tool's response](./images/connections-check.png)

Things to know about a check:

- The alert is titled `Speedscale connection check: <connection name>`. Its text names who asked for it and says that no monitor is in breach.
- Nothing resolves it automatically. A PagerDuty incident opened by a check stays open until you send the recovery or someone resolves it in PagerDuty.
- The alert and its recovery are paired by the connection's name. If you rename the connection between the two, the recovery does not close the alert, and you close it in the tool.
- In Datadog and PagerDuty, a second alert sent before the recovery joins the one still open.
- Each check is recorded on the activity feed with the person who sent it.

Each tool can leave checks out of automation built on Speedscale alerts:

| Tool | A check carries |
| --- | --- |
| Datadog | The tag `speedscale_connection_check:true` |
| PagerDuty | `connection_check: true` in the incident's custom details |
| Webhook | `"connection_check": true` in the body |

## Change or delete a connection

Click **Edit** on a connection's row to change its name, its settings or its secrets. Monitors that send to it keep sending to it.

Click **Delete** to remove a connection and its saved secrets. A connection that a monitor sends to cannot be deleted. Remove it from those monitors first; the message names them.

## When a notification is not delivered

Each notification is tried up to three times, a second or two apart. If a connection still has not accepted it, the newest notification of the alert is sent to that connection again once a minute for up to an hour.

Connections are sent to at the same time, so one tool that is slow or down does not hold up the others.

The outcome for each connection is in the alert's history on the monitor's page, such as "not delivered after 3 tries" with the tool's answer.
