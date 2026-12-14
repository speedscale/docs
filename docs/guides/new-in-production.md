---
title: New endpoints and hosts
description: "Speedscale keeps, for every service, the endpoints it serves and the outbound hosts it calls, with when each was first seen. The service page and the weekly digest show what is new."
---

# New endpoints and hosts

Speedscale keeps a list, for every service, of the endpoints it serves and the outbound hosts it calls, with the time each was first seen.

The list answers "what did this service start using this week?" without searching traffic. A new endpoint is often a release that shipped without a test. A new outbound host is often a dependency nobody reviewed.

## What is recorded

Speedscale reads the traffic it captures, about 15 minutes behind, and adds each endpoint or outbound host it has not seen the service use before.

| Kind | How it is named |
| --- | --- |
| Endpoint | The method and path of an inbound request, with identifier-shaped segments folded to `{id}` and the query string left out, such as `GET /orders/{id}` |
| Outbound host | The host of an outbound request as it was captured, usually with its port, such as `ledger.internal:8443` |

Only captured traffic counts. Requests sent by a replay are left out.

An item keeps the time it was first seen. Seeing it again does not change that time.

A service is kept apart in each cluster and namespace it runs in. Where a service runs in several, the service page and the digest show them together, and an item takes its earliest sighting.

Speedscale keeps up to 2,000 endpoints and hosts for a service in one cluster and namespace. A service with more usually has paths that are not endpoints, such as free text in the path, and the items seen after the first 2,000 are not kept.

Recording started when this feature reached your tenant. First seen is the first time Speedscale saw an item after that, not when your code began to use it.

## When something is new

An endpoint or host is **New** when it was first seen in the last 7 days.

A service's first 7 days are a learning period: everything it uses then is first seen, but none of it is new. Without the learning period, a service that just started sending traffic would show every endpoint it has as new.

## On the service page

The **Endpoints** and **Dependencies** tables of the service page have a **First seen** column. An item first seen in the last 7 days has a **New** label. Hover a date for the exact time.

A dash means Speedscale has no record of that host for the service, for example because the calls happened before recording started and have not happened since.

While a service is still in its learning period, a note under each table says when **New** labels start.

## In the weekly digest

The weekly digest has a **New in production** section with, for each service, how many endpoints and outbound hosts were new that week. It never names them. See [New in production](../reference/weekly-digest.md#new-in-production).

## Alerts

To be told within minutes, rather than once a week, create a new-surface traffic monitor. It alerts when a service starts using an endpoint or host it was not seen using before. The list on this page is kept for every service, whether or not a monitor covers it.
