---
title: Record Google Pub/Sub traffic
sidebar_label: Google Pub/Sub
description: "Record a Google Pub/Sub publisher or subscriber with proxymock, against the emulator or the Pub/Sub service, or in Kubernetes, and read the messages each StreamingPull and Pull call received."
---

# Record Google Pub/Sub traffic

The Google Cloud client libraries call Pub/Sub over gRPC, on `pubsub.googleapis.com:443` or a regional endpoint, so proxymock records Pub/Sub calls as gRPC calls. Everything in [Record gRPC traffic](../../grpc/record.md) applies. The PHP library falls back to the REST API when its gRPC extension is missing, and those calls are recorded as HTTP.

## What the client does

- **A publisher** sends unary `Publish` calls, each with one or more messages.
- **A subscriber** built on a high-level client opens a bidirectional `StreamingPull` stream, sends its subscription in the first request, and receives messages on the stream. It acknowledges them with separate unary `Acknowledge` and `ModifyAckDeadline` calls, or on the stream itself. Some subscribers use unary `Pull` calls instead.

A subscriber keeps its stream open for as long as it runs and ends it by cancelling it. proxymock records such a stream as an ordered sequence of parts, a [long-lived stream](../../grpc/long-lived-streams.md), which the mock serves as one stream.

## Record against the emulator

The Pub/Sub emulator speaks plaintext gRPC, so the simplest recording maps a local port to it. Start the emulator, create your topic and subscription, then map a port:

```bash
gcloud beta emulators pubsub start --host-port=localhost:8085
proxymock record --map 18085=localhost:8085
```

Point the client libraries at the mapped port with the variable they read for the emulator:

```bash
PUBSUB_EMULATOR_HOST=localhost:18085 ./your-app
```

Use the app, then stop the recorder with Ctrl-C.

## Record against the Pub/Sub service

The service is reached over TLS, so the client must send its calls through proxymock and trust the proxymock CA. Set the proxy variables your runtime honors, such as `grpc_proxy` or `HTTPS_PROXY`, to the recorder's outbound port, and trust `~/.speedscale/certs/tls.crt`. The [language reference](../../getting-started/language-reference.md) shows both for each runtime. Record with a test project where you can, because the recording holds the messages your app published and received.

## What gets recorded

Each call is one file under a directory named for the host, such as `pubsub.googleapis.com`. The location is the gRPC method, such as `/google.pubsub.v1.Publisher/Publish` or `/google.pubsub.v1.Subscriber/StreamingPull`.

- **`Publish`** keeps the topic and each message's data, attributes and ordering key, and the message IDs Pub/Sub returned.
- **`StreamingPull`** keeps the requests the client sent, starting with the one that names the subscription, and every response the service pushed, each with its messages and ack IDs and the time it arrived.
- **`Pull`** keeps the messages it returned.

proxymock names the fields with the Pub/Sub `.proto` files it ships with, so the messages read as JSON with their field names. See [Name fields with your .proto](../../grpc/name-fields-with-your-proto.md).

This filter lists every subscriber call, which is also the filter that picks the deliveries to republish when you [test a subscriber](../test-a-consumer.md#google-pubsub):

```text
(location CONTAINS "google.pubsub.v1.Subscriber")
```

## Read the recording

Open the recording with `proxymock web` and select a Pub/Sub call in **Requests**. A `Publish`, `Pull`, `StreamingPull`, `Acknowledge` or `ModifyAckDeadline` call has a **Pub/Sub** tab, whether it was made over gRPC or the REST API:

- **The header** names the topic or subscription, with its full name below the short one, and the method. A REST call is marked **REST**. A summary line follows, such as "Delivered 12 messages over 3 stream responses".
- **The messages**, one entry per message. Each shows its message ID and ordering key, and for a delivered message its publish time, delivery attempt and ack ID. A `StreamingPull` message also shows which stream response carried it. Below them are the attributes and the data, shown decoded, with JSON pretty-printed, text as sent and binary as base64, or as hex with the **Hex** toggle.
- **The ack IDs** an `Acknowledge` or `ModifyAckDeadline` call sent, or that the client sent on a `StreamingPull` stream.

A stream recorded only in part says so, and the messages after that point are not shown. The tab is not shown in compare views.

### Filter by topic or subscription

The magnifier buttons next to the topic or subscription in the **Pub/Sub** tab add a filter to **Requests**: one keeps only the calls where the topic or subscription is this one, the other hides them.

You can also add these filters yourself. In **Filters**, add a filter and choose **Pub/Sub topic** or **Pub/Sub subscription** with **is** or **is not**. The value is a full name, such as `projects/my-project/topics/orders`, or a short name, such as `orders`. The value box suggests the names in the recording. A short name also matches longer names that start with it, so `orders` matches `orders-dlq`; use the full name to match one topic exactly. A value that is neither a full name nor a short name is outlined in red and not applied.

A Pub/Sub filter is a filter row of its own and cannot be added inside a filter group. It matches calls by the routing header the Google client libraries send with each call, over gRPC or REST, so a REST call from a hand-written client that leaves the header out is not matched.

## In a cluster

In Kubernetes, the sidecar can decrypt outbound TLS to record Pub/Sub, and the [eBPF collector](/reference/ebpf-traffic-collection/) can read plaintext where the application opens the TLS connection. Both capture `StreamingPull` by default. Look for a `StreamingPull` call containing messages before you create the snapshot. See [Record a subscriber in your cluster](../../../guides/message-brokers/google-pubsub.md#record-a-subscriber-in-your-cluster) for troubleshooting. Java subscribers built on `google-cloud-pubsub` need a current Java agent image. See [gRPC Java and Google Cloud clients](/reference/java/agent#grpc-java).

[REST clients](../../../guides/message-brokers/google-pubsub.md#rest-clients) are captured as outbound HTTP calls. If you use a [push subscription](../../../guides/message-brokers/google-pubsub.md#push-subscriptions), capture the inbound HTTP deliveries to your handler.

## Next

- [Mock a broker](../mock-a-broker.md#google-pubsub)
- [Run your service against the mock](../../../guides/message-brokers/google-pubsub.md#run-against-the-mock), or [drive messages into Pub/Sub](../../../guides/message-brokers/google-pubsub.md#drive-pubsub-from-a-recording) from the recording
- [Test a consumer](../test-a-consumer.md#google-pubsub)
- [Connect to the broker](../connect-to-the-broker.md#google-pubsub)
