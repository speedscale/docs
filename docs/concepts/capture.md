---
description: "Capture application traffic with Speedscale to enhance API testing, load testing, and chaos testing using real data for accurate diagnostics and replays"
sidebar_position: 1
---
# Capturing Traffic

<iframe src="https://www.youtube.com/embed/0bdI6vhNavQ?rel=0&modestbranding=1" width="640" height="582" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>

Speedscale captures [traffic](/reference/glossary.md#traffic) flowing through your application, including inbound and outbound traffic. For Kubernetes, start with [Kubernetes capture with eBPF and Java Agent](/guides/capture/kubernetes) to configure and verify capture.

:::info Capture methods on Kubernetes
The eBPF collector is the standard default for the cluster-wide operator. Sidecar capture is deprecated for cluster-wide operator installs and is the capture method for [namespace-scoped installs](/getting-started/installation/install/kubernetes-namespaced). See [the proxy sidecar](/reference/glossary.md#proxy) and [sidecar capture for namespaced installs](/guides/capture/sidecar-namespaced). The sidecar also works with the cluster-wide operator, for workloads that do not meet the eBPF requirements.
:::

## Why capture traffic?

Capturing traffic is necessary for replaying traffic.
This is more accurate than simulated tests because it's the actual data that would flow through your application.
By using real data, it is easier to diagnose and reproduce problems, such as an occasional spike in traffic that causes downtime.

Additionally, that data can provide a basis for load testing.
Using Speedscale's test configurations, the traffic can be multiplied, replayed
over a longer period, or have various errors introduced to do chaos testing.

## Snapshots

A snapshot is a point in time set of captured traffic. It contains all the
inbound and outbound traffic to and from a service to be used for a replay
later on. A snapshot is created using a set of filters, the minimum set being
the service and time range. More filters can be added [as shown
here](/guides/creating-a-snapshot.md).

In addition to filtering, snapshots can be transformed before use in replays.
For eg. you may have timestamps as part of the header in your captured ingress
and your application rejects timestamps older than an hour. You can configure
[Traffic Transforms](/guides/transformation/overview) to achieve this.

## The Request Response Pair

An observability alert can also select already recorded traffic through the experimental [alert-triggered snapshot receiver](/guides/alert-triggered-snapshots). Recording must cover the incident before notification arrives. The receiver preserves an event-based interval and keeps outbound dependency context alongside matching inbound failures.

Snapshots, as referenced above, are made up mostly of request / response pairs,
with a bit of metadata on top.  The request / response pair, often referenced
as just [RRPair](/reference/glossary.md#rrpair), is the Speedscale internal representation in which all traffic
is stored. Speedscale stores captured traffic as RRPairs, a snapshot
is made of a collection of RRPairs, and new RRPairs are created and modified
during a replay. As suggested by the name RRPairs contain a request and
associated response with all of the details parsed into individual fields.
