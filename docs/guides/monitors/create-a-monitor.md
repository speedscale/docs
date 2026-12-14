---
title: Create a traffic monitor
description: "Create a Speedscale traffic monitor from the Monitors page or from a traffic viewer filter: choose the type, set the condition, read the preview, pick connections, and read the monitor's page afterwards."
sidebar_position: 1
---

# Create a traffic monitor

A [traffic monitor](../../concepts/traffic-monitors.md) watches captured traffic and raises an alert, with the traffic that triggered it, when requests match a rule or a service starts using something new.

You need the Developer role or above to create, edit, pause or delete a monitor. A tenant can have up to 25 monitors.

## Start the form

There are two ways in.

- On the **Monitors** page, click **New monitor**.
- In the [traffic viewer](../capture/filter.md), build a filter, open the menu next to **Save** and choose **Create monitor from this filter**. The form opens with that filter. The viewer's time range is left behind, because the monitor's window supplies the time.

The second way is the better one for a payload rule. You see the requests the filter matches before you alert on them.

## Fill in the form

![The New monitor form: a name, the Payload rule type, a filter on the checkout service, the preview of the two services it covers, the condition, and a Datadog connection to send alerts to](./images/monitor-form.png)

| Field | What to enter |
| --- | --- |
| **Name** | Up to 200 characters. It is the start of every notification's title |
| **What it looks for** | **Payload rule** or **New surface** |
| **Filter** | The services, namespaces or clusters to cover. For a payload rule, everything else in the filter decides which requests match |
| Condition | For a payload rule: **Alert when a service has more than** a number of **matching requests**, or a **% of its requests matching**, **in** a window from 5 minutes to 24 hours |
| **Check every** | 1 minute to 1 hour, and never longer than the window |
| **Send an open alert again** | **Never**, or every 10 minutes to 24 hours |
| **Send alerts to** | Up to 10 [connections](./connections.md). Without one, alerts show on the monitor's page only |
| **Keep an evidence snapshot of the matching requests when an alert opens** | On unless you turn it off. **Most requests in a snapshot** is 10,000 when empty |

A threshold of 0 alerts on the first matching request.

For a new-surface monitor the condition is one setting: how long a new endpoint or outbound host keeps its service in alert, one hour unless you change it. Turn on **Only alert on endpoints missing from the service's uploaded API contract** to leave out endpoints the service's OpenAPI contract describes.

## Read the preview

The preview runs whenever the filter or the type changes. It counts the last 15 minutes and shows:

- the services the filter resolves to, with their cluster and namespace
- for each service, its matching requests and all of its requests
- how long the count took, and how long one minute of it took

For a new-surface monitor it shows how many endpoints and hosts each service used in the last 15 minutes.

Check two things before saving.

1. The services are the ones you mean. A bare service name covers that name in every cluster and namespace.
2. The matches are what you expect. If a service already has more matches than your threshold, the monitor alerts on its first check.

The monitor is saved once the preview accepts its filter. A filter is refused when:

| The preview says | What to change |
| --- | --- |
| The filter must include at least one service, namespace or cluster | Add one. A filter that only excludes is not enough |
| The filter matches no service | Name a service that has captured traffic. Hidden services are left out unless the filter names them |
| The filter matches more than 20 services | Narrow it by service, namespace or cluster |
| One minute of it took too long to count | A monitor may take 2 seconds for one minute of traffic. Narrow it to fewer services, or match on a field that fewer requests carry |
| The filter cannot use one of its fields | See [what a monitor's filter cannot use](./limits.md#what-a-monitors-filter-cannot-use) |

If the count over the last 15 minutes does not finish in time, the services are listed without counts and the monitor can still be saved.

## After saving

The first check runs within a minute or two. Until then the monitor shows **Not checked yet**.

A new monitor starts with its last five minutes counted, so a 5-minute window is full on the first check. A longer window fills forward from there. An alert can open on a window that is not full yet, and it resolves only after a whole window has been counted.

## Read a monitor's page

Click a monitor to open its page.

- The settings are read back as sentences, with the filter and the connections it sends to.
- While an alert is open, the page says how long it has been alerting and which services are in breach, with links to the **Evidence snapshot** and the **Matching traffic**.
- The services table shows each service's state, matches and requests, and since when.
- **Alerts** lists the alert history. Open an alert to see what happened in it: when it opened, which services went into breach or left it, each re-send and the resolve. Each notification shows whether each connection accepted it, and up to three example requests.

A link to an alert, such as the one in a notification, opens the monitor's page on that alert.

![A monitor's page while alerting: the open alert with links to the evidence snapshot and the matching traffic, the state of each of its six services, and the alert history with the outcome for each connection](./images/monitor-page.png)

## Pause, edit or delete

| Action | What happens |
| --- | --- |
| **Pause** | The monitor is kept but not checked. An open alert is resolved in the tools it was sent to, with a note that the monitor was paused |
| **Resume** | The first check runs within a minute or two |
| **Edit** | Changing the filter or the type runs the preview again. Changing the type, the filter or the condition starts the monitor's counts again. An open alert is kept, and resolves once a whole window holds no breach |
| **Delete** | The alert history is deleted with the monitor, and an open alert is resolved in the tools it was sent to. Evidence snapshots are kept |
