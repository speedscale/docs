---
title: Traffic monitor limits
description: "What a Speedscale traffic monitor can and cannot see: body rules match valid JSON bodies of at most 3 MB, redacted fields hold their redacted values, detection takes minutes, and the numeric limits on monitors and connections."
sidebar_position: 8
---

# Traffic monitor limits

A [traffic monitor](../../concepts/traffic-monitors.md) alerts on what Speedscale captured and indexed. Three things follow from that, and each can make a monitor stay quiet when you expect an alert.

## Body rules match JSON bodies of at most 3 MB

A filter on a field of the request or response body, **Request Body** or **Response Body** in the filter editor, is matched against the indexed copy of the body. A body is indexed only when it is valid JSON and at most 3 MB.

A request whose body is not indexed can never match a body rule. This covers:

- bodies larger than 3 MB
- bodies that are not JSON, such as XML, HTML, plain text or binary
- JSON that does not parse, such as a body cut off partway

Those requests still count toward the service's total, so with a share of requests as the condition they lower the share.

Filters on the status, headers, endpoint, host, operation, direction and duration do not depend on the body and match whatever the body is.

## Redacted fields hold their redacted values

[DLP](../dlp/index.md) masks sensitive values in your cluster before traffic reaches Speedscale. A monitor reads the same masked traffic as the traffic viewer.

- A body rule on a masked field compares against the `REDACTED-` token, never the original value. A rule such as "`card.number` is 4111111111111111" cannot match once `card.number` is masked.
- A rule on a field next to a masked one works as usual.
- Example requests and the evidence snapshot of an alert hold the masked traffic too.

Build the filter in the traffic viewer first. What the viewer shows for a field is what the monitor compares against.

## Detection takes minutes

A monitor is not a real-time check.

| Step | Time |
| --- | --- |
| Captured traffic becomes searchable | Up to about 90 seconds |
| A monitor reads traffic | 2 minutes behind real time |
| Monitors are checked | Once a minute at most, and as often as the monitor's **Check every** says |
| An evidence snapshot is started | Up to 15 seconds before the alert goes out |

With a check every minute, expect an alert two to three minutes after the requests that caused it. With the default check every 5 minutes, expect up to about seven.

An alert takes longer to resolve than to open. It resolves only when no service is in breach over a whole window, so a monitor with a 1-hour window resolves an hour after the last breach at the earliest.

When Speedscale's indexing of your traffic falls behind, a monitor shows **Delayed** with the reason and waits. It catches up minute by minute afterwards, so a breach during the delay is still found, later. A monitor more than an hour behind starts again at the newest traffic and skips what lies between.

## A monitor sees captured traffic only

- A service that is not captured has no traffic to match, and shows **No data**.
- Traffic dropped by a capture filter rule never reaches a monitor.
- Replays and mock traffic are not counted, so a load test does not raise an alert.

See [What No data means](../../concepts/traffic-monitors.md#what-no-data-means).

## What a monitor's filter cannot use

A monitor's filter takes the fields of the [traffic viewer's filter](../capture/filter.md) except these:

| Field | Why |
| --- | --- |
| **Time Range** | The monitor's window supplies the time |
| **Source**, other than captured traffic | A monitor watches captured traffic |
| **Sampled** | A monitor counts every request |
| **Snapshot**, **Report** | A monitor watches live traffic |
| **UUID** | It names a single request |
| **Query Parameter** | The count cannot read it. Use a header, the endpoint or a body field |
| Whole-body comparisons, XPath and SOAP XPath | The count cannot read them. Use **Request Body** or **Response Body** with a key |
| Workload or service id | Name the service, namespace or cluster |

The filter must also include at least one service, namespace or cluster. A filter that only excludes them is refused.

A new-surface monitor's filter names services, namespaces and clusters and nothing else.

## Numbers

| Limit | Value |
| --- | --- |
| Monitors in a tenant | 25 |
| Services one monitor covers | 1 to 20 |
| Connections one monitor sends to | 10 |
| Monitor name | 200 characters |
| Window | Whole minutes, 5 minutes to 24 hours |
| Check interval | Whole minutes, 1 minute at least, never longer than the window. 5 minutes unless you change it |
| Re-send of an open alert | Never, or whole minutes from 10 minutes to 24 hours |
| Threshold | Zero or more. A count is a whole number. A share is under 100 percent |
| Time to count one minute of a monitor's traffic when it is saved | 2 seconds |
| Requests in an evidence snapshot | 10,000 unless the monitor sets another number |
| Example requests in a notification | 3 |
| New endpoints and hosts listed for one service in an alert | 20 |
| Endpoints and outbound hosts a new-surface monitor keeps for one service | 2,000 |
| Learning period of a new-surface monitor | 7 days for each service |
| Connections in a tenant | 50 |
| Connection name | 100 characters |
| Request headers on a webhook connection | 10 |
| Time a tool has to answer a notification | 10 seconds |
| Tries for one notification | 3, then once a minute for up to an hour |

A service with more than 2,000 endpoints and outbound hosts usually has paths that are not endpoints, such as free text in the path. A new-surface monitor that covers one shows **Cannot run** and names the service. Narrow the filter to leave that service out.
