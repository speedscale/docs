---
title: Traffic monitors
description: "What a Speedscale traffic monitor is: a saved rule over captured traffic that raises one alert per monitor, with the traffic that triggered it attached. Covers scope, states, No data and where alerts show."
sidebar_position: 12
---

# Traffic monitors

A traffic monitor is a saved rule over captured traffic. When the rule is broken, the monitor raises an alert and attaches the traffic that triggered it.

A traffic monitor reads what your services send and receive, so it can alert on things only a payload shows: a `200` response whose body carries an error, a card number in a response, or a service that starts calling a host it never called before. Use your metrics tool for latency, error rates and outages. Use a traffic monitor for what is inside the requests.

Monitors are on the **Monitors** page of the dashboard, under **Analyze**.

## The two types

| Type | Alerts when |
| --- | --- |
| Payload rule | Too many of a service's requests pass the monitor's filter within a window, as a count or as a share of the service's requests |
| New surface | A service serves an endpoint or calls an outbound host it was not seen using before |

## What a monitor is made of

| Part | Meaning |
| --- | --- |
| Filter | The same filter the [traffic viewer](../guides/capture/filter.md) uses. It says which services the monitor covers and, for a payload rule, which requests match |
| Condition | For a payload rule: more than a number of matching requests, or more than a percentage of the service's requests, within a window of 5 minutes to 24 hours |
| Check interval | How often the condition is checked: 5 minutes unless you change it, 1 minute at least, and never longer than the window |
| Connections | Where alerts are sent: up to 10 of your [connections](../guides/monitors/connections.md) to Datadog, PagerDuty, Slack or a webhook. A monitor without a connection shows its alerts in the dashboard only |
| Re-send | How often an open alert is sent again: never unless you set it, or every 10 minutes to 24 hours |
| Evidence | Whether a snapshot of the matching requests is kept when an alert opens. On unless you turn it off |

## How the filter resolves to services

A monitor has no separate service field. The services it covers are the ones its filter resolves to, the same way the traffic viewer resolves that filter.

- The filter must include at least one service, namespace or cluster.
- A service is a name in one namespace of one cluster. A filter on the name `checkout` covers every `checkout` in every cluster and namespace unless the filter also names those.
- The filter must resolve to between 1 and 20 services. The form lists them before you save.
- The services are resolved again on every check. A monitor on a namespace picks up a new service in that namespace without an edit.
- Hidden services are left out unless the filter names them.
- A monitor counts captured traffic only. Replays and snapshots are never counted.

If the filter later resolves to more than 20 services, the monitor shows **Cannot run** and its connections are told once. It does not drop services to fit.

## The threshold applies to each service

A payload rule counts each service on its own. It does not add the services together.

Take a rule of "more than 10 matching requests in 5 minutes" over six services:

| Counts in the window | Result |
| --- | --- |
| `checkout` has 12, the others have 0 | An alert that names `checkout` |
| All six have 3 each, 18 in total | No alert, because no service is over 10 |

This is what lets an alert say which service is in breach. A problem spread thinly over many services stays under the threshold. Lower the threshold or use a share of requests if that matters to you.

## One alert per monitor

A monitor has at most one open alert, however many services it covers.

- The alert opens when the first service goes into breach.
- Every notification lists the services in breach with their counts.
- A service that goes into breach or leaves it while the alert is open is written to the alert's history. It goes out with the next re-send. It does not open a second alert.
- The alert resolves when no service is in breach over a whole window.
- Pausing or deleting a monitor resolves its open alert in the tools it was sent to. The resolve says why, so nobody reads it as a recovery.

Each alert keeps its history: when it opened, which services joined and left, each re-send, the resolve, and whether each connection accepted each notification.

## States

A monitor is in one of three states.

| State | Meaning |
| --- | --- |
| OK | No service is in breach |
| Alerting | At least one service is in breach |
| No data | No service the monitor covers had captured traffic in the window |

Each service also has its own state for the monitor: **OK**, **In breach** or **No data**. A new-surface monitor shows **Learning** for a service in its first seven days.

The dashboard shows four more things a monitor can be:

| Shown as | Meaning |
| --- | --- |
| Paused | The monitor is kept but not checked |
| Cannot run | The monitor is not checked until its settings or its services change. The reason is on the monitor's page |
| Delayed | The monitor is not counted up to date, so its state may be old. The reason is on the monitor's page |
| Not checked yet | A new monitor before its first check, which runs within a minute or two |

A delayed monitor never resolves an alert and never reports No data. It waits until it has counted up to date.

## What No data means

No data means Speedscale captured no traffic for the service in the window. It does not mean the service is healthy.

Speedscale only sees traffic from workloads it captures, and capture can be narrowed by filter rules. A quiet service and a service whose capture stopped look the same, so a monitor never shows either as OK.

- A monitor is in No data only when every service it covers is.
- When some services have traffic and others have none, the monitor shows how many are reporting, such as "4 of 6 reporting", and the silent services show No data on their own.
- No data sends no notification.

## How fast a monitor alerts

A monitor detects in minutes, not seconds.

Captured traffic takes up to about 90 seconds to become searchable, so a monitor reads traffic two minutes behind real time. With a check every minute, an alert usually goes out two to three minutes after the requests that caused it.

See [Limits](../guides/monitors/limits.md) for what else follows from how monitors read traffic.

## Evidence snapshot

When an alert opens, the monitor cuts one [snapshot](../guides/creating-a-snapshot.md) of the requests that matched, from the services in breach at that moment, over the window that opened the alert.

- The snapshot holds at most 10,000 requests unless the monitor sets another number. When more matched, it keeps an even sample over the whole window and the alert's page says so, such as "about 1 in 4 of the matching requests".
- Every notification of the alert links to the snapshot.
- A re-send or a service that joins later cuts no second snapshot.
- If the snapshot cannot be started, the alert is sent without it and the alert's page says why.

You can replay the evidence snapshot like any other snapshot.

## New-surface monitors

A new-surface monitor keeps, for each service, the endpoints the service serves and the outbound hosts it calls.

- An endpoint is the operation and the path with id-like segments collapsed, such as `GET /orders/{id}`. A host is kept as captured, port included, such as `api.example.com:443`.
- The filter names services, namespaces and clusters and nothing else. The monitor takes no threshold.
- Each service's first seven days of traffic are learned without an alert. The seven days start when the monitor first sees that service, so a service that joins later gets its own week.
- After that, the first sight of an endpoint or host puts the service in breach for the monitor's window, one hour unless you change it. The alert lists up to 20 new items for each service with the time each was first seen.
- An item is known from the minute it is seen, so it alerts once.
- A further new item while the alert is open is sent at once as an update of the same alert.

With **Only alert on endpoints missing from the service's uploaded API contract** on, an endpoint the service's OpenAPI contract describes is learned without an alert. Outbound hosts always alert. A service without a contract has no documented endpoint.

## Where alerts show

| Place | What it shows |
| --- | --- |
| Monitors page | Every monitor with its type, state, services and last alert. Monitors that need someone come first |
| A monitor's page | Its settings, the open alert with its evidence snapshot and matching traffic, the state of each service, and the alert history |
| A service's page | A **Monitors** panel with each monitor that covers the service, a count such as "2 alerting" next to the service's name, and an **Alerts** lane on the timeline with a bar for each stretch the service spent in breach |
| Services list | A count such as "1 alerting" next to the service's name |

![The Monitors page with three monitors: one alerting with 4 of 6 services reporting, one OK and one paused](../guides/monitors/images/monitors-list.png)

On the service pages, a service counts as alerting only while that service is in breach itself. A monitor that is alerting because of another service shows as OK on this service's page.

![The checkout service's page: "1 alerting" next to its name, a red bar on the Alerts lane of the timeline, and the Monitors panel listing the monitor as Alerting](../guides/monitors/images/service-page-alerting.png)

![The Services list with "1 alerting" next to checkout and nothing next to cart and payments](../guides/monitors/images/services-list-alerting.png)

## Who can do what

| Action | Role |
| --- | --- |
| See monitors, alerts and connections | Any role |
| Create, edit, pause and delete monitors | Developer and above |
| Add, change, check and delete connections | Admin |

See the [access model](../security/access-model.md) for the roles.

## Next steps

- [Create a traffic monitor](../guides/monitors/create-a-monitor.md)
- [Set up connections](../guides/monitors/connections.md)
- [Alert on an error inside a 200 response](../guides/monitors/alert-on-error-in-200.md)
