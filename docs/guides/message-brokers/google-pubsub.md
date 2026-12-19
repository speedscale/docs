---
title: Google Pub/Sub
description: "Capture, mock and replay Google Pub/Sub traffic with Speedscale and proxymock: run a Pub/Sub client against the mock, drive a subscriber under test by republishing the messages it received, or load a topic with the messages a publisher sent."
sidebar_position: 11
---

## Choose a workflow

| If you want to | Start here |
| --- | --- |
| Capture a publisher or subscriber on your machine | [Record Google Pub/Sub traffic](../../proxymock/message-brokers/record/google-pubsub.md) |
| Run your service with no Pub/Sub, answered from its own recording | [Run your service against the mock](#run-against-the-mock) |
| Send the messages your service published into a topic, at any volume | [Drive messages into Pub/Sub](#drive-pubsub-from-a-recording) |
| Check retry behavior without a broker | [Mock a Pub/Sub subscriber](#mock-a-pubsub-subscriber) |
| See whether a subscriber keeps up under load | [Republish recorded deliveries](#drive-a-subscriber-by-republishing) and [check the subscriber's backlog and acknowledgements](#check-that-the-subscriber-kept-up) |
| Check what a publisher sent | [Catch a publisher regression](#catch-a-publisher-regression) |
| Load a topic with what a publisher sent | [Load Pub/Sub from a publisher's recording](#load-from-a-publisher) |
| Replay a push subscriber's HTTP handler | [Push subscriptions](#push-subscriptions) |

## Background

The Google Cloud client libraries talk to Pub/Sub over gRPC, on `pubsub.googleapis.com:443` or a regional endpoint, so Speedscale records Pub/Sub calls as gRPC calls. The PHP library falls back to the REST API when its gRPC extension is missing, and some clients are configured to use REST. Those calls are recorded as HTTP, and the mock and republish handle them as they handle the gRPC calls. See [REST clients](#rest-clients).

A publisher sends unary `Publish` calls. A subscriber built on a high-level client opens a bidirectional `StreamingPull` stream, receives messages on it, and acknowledges them with separate unary `Acknowledge` and `ModifyAckDeadline` calls. Some subscribers use unary `Pull` instead.

A push subscription delivers messages to your service as inbound HTTP requests instead. See [push subscriptions](#push-subscriptions).

For more information about Google Pub/Sub, see the [Google Cloud Pub/Sub documentation](https://cloud.google.com/pubsub).

## What is supported

| Call | Capture | Mock | Replay |
|---|---|---|---|
| `Publish` | Yes, as gRPC | Yes, by topic with new message IDs ([mock a publisher](#mock-a-pubsub-publisher)) | Yes, as gRPC, or its messages can be [republished to load a topic](#load-from-a-publisher) |
| `Acknowledge` and `ModifyAckDeadline` | Yes, as gRPC | Yes, without matching ([mock a subscriber](#mock-a-pubsub-subscriber)) | Yes, as gRPC |
| Other unary calls, such as `GetSubscription` | Yes, as gRPC | Yes, as gRPC | Yes, as gRPC |
| `Pull` | Yes, as gRPC | Yes, from the recorded messages ([mock a subscriber](#mock-a-pubsub-subscriber)) | Its messages can be republished to drive a subscriber |
| `StreamingPull` | Yes, as a streamed gRPC call, kept in parts when it runs long | Yes, from the recorded messages ([mock a subscriber](#mock-a-pubsub-subscriber)) | Its messages can be republished to drive a subscriber |
| REST `:pull`, `:acknowledge`, `:modifyAckDeadline` and `:publish` | Yes, as HTTP | Yes, as their gRPC equivalents are ([REST clients](#rest-clients)) | `:pull` messages can be republished to drive a subscriber, and `:publish` messages to load a topic |
| Push deliveries to your service | Yes, as inbound HTTP | Not needed | Yes, as inbound HTTP ([push subscriptions](#push-subscriptions)) |

Capture needs TLS interception, as for any gRPC service. A subscriber keeps its `StreamingPull` stream open and ends it by cancelling it; capture keeps such a stream as one or more parts of a [long-lived stream](/proxymock/grpc/long-lived-streams/), which the mock serves as one stream. proxymock and cloud capture both record streamed calls.

## Use a recording of your Pub/Sub client {#client-recording}

Your service is a Pub/Sub client when it publishes to a topic, reads a subscription, or does both, such as a service that queues its own work on a topic and processes it from a subscription on that topic. You record the service once, running for real against Pub/Sub. The recording can then be used in two ways:

| Option | Your service | Pub/Sub | Use it to |
| --- | --- | --- | --- |
| [Run your service against the mock](#run-against-the-mock) | Runs for real and receives the recorded requests | Not needed: proxymock or the Speedscale responder answers in its place | Test the service on a laptop or in CI with the same messages every time, with no project, emulator or credentials |
| [Drive messages into Pub/Sub](#drive-pubsub-from-a-recording) | Not needed | A real project or the emulator | Load a topic and the subscribers behind it with the messages your service published, at any volume |

### Record your service

Both options start from the same recording. The steps below use proxymock on your machine; to record and replay in Kubernetes with Speedscale cloud, see [in your cluster](#client-recording-in-your-cluster). Run your service against Pub/Sub, or the [Pub/Sub emulator](https://cloud.google.com/pubsub/docs/emulator), through proxymock, and send it the requests that make it publish:

```mermaid
flowchart LR
  client[Your test client] -->|requests| inbound[proxymock :4143]
  inbound --> svc[Your service :8080]
  svc -->|Publish, StreamingPull, Acknowledge| outbound[proxymock :18085]
  outbound --> pubsub[(Pub/Sub or the emulator :8085)]
  inbound -.-> rec[(Recording)]
  outbound -.-> rec
```

With the emulator on port 8085:

```bash
proxymock record --out proxymock/recording --app-port 8080 --map 18085=localhost:8085
PUBSUB_EMULATOR_HOST=localhost:18085 ./your-service
curl -X POST localhost:4143/orders -H 'Content-Type: application/json' -d '{"orderId":"ord-001","amount":10.5}'
```

The client library connects to `localhost:18085` directly, so `--map` puts proxymock between the service and Pub/Sub. Against the Pub/Sub service itself, record through proxymock's outbound proxy instead, as described in [Record Google Pub/Sub traffic](../../proxymock/message-brokers/record/google-pubsub.md).

The recording holds the requests your service received under `localhost`, and its Pub/Sub calls under the Pub/Sub host: a `Publish` for each batch the client library sent and, when the service also subscribes, its `StreamingPull` stream with the messages it received and its `Acknowledge` and `ModifyAckDeadline` calls. Stop the service before you stop the recording, so its `StreamingPull` stream ends and is kept.

### Option 1: Run your service against the mock {#run-against-the-mock}

Your service runs for real in the recording and in the replay. What changes is the Pub/Sub it talks to: in the replay it is the mock, which plays Pub/Sub's publisher and subscriber roles from the recording, and the replay sends the service the requests you recorded.

```mermaid
flowchart LR
  rec[(Recording)] --> replay[proxymock replay]
  replay -->|recorded requests| svc[Your service :8080]
  svc -->|Publish: accepted with new message IDs| mock[proxymock mock :18085, in place of Pub/Sub]
  mock -->|StreamingPull: the recorded messages| svc
  rec --> mock
```

Start the mock on the port the service recorded through, start the service against it, then replay the recorded requests:

```bash
proxymock mock --in proxymock/recording --map 18085=localhost:8085 --no-passthrough
PUBSUB_EMULATOR_HOST=localhost:18085 ./your-service
proxymock replay --in proxymock/recording --test-against http://localhost:8080 --fail-if 'requests.failed!=0'
```

No emulator or project is needed, and with `--no-passthrough` nothing reaches Pub/Sub. For each Pub/Sub call the service makes, the mock does this:

- `Publish`: accepts the messages for any topic the recording published to, with a new message ID for each, as described in [mock a publisher](#mock-a-pubsub-publisher). A publish that Pub/Sub would refuse is refused.
- `StreamingPull`: matches the stream by its subscription and sends the messages the recording received on that subscription, with their data, attributes, ordering key and message ID, at the recorded pace. See [mock a subscriber](#mock-a-pubsub-subscriber).
- `Acknowledge` and `ModifyAckDeadline`: end or extend each delivery, and redeliver a message the service nacks or lets expire.

The replay compares each response your service returns with the recorded one. Every call the mock served is in its observed output, tagged `HIT` when it came from the recording. To check what the service did with the messages it received, check its own state or output after the replay.

To compare what the service published with the recording too, add the [`httpOutput`](../../reference/configuration/assertions/httpoutput.md#google-pubsub-publishes) assertion to a test config, for example in `proxymock/testconfigs/publish-check.json` made with `proxymock test-config new publish-check --from standard`:

```json
{
  "type": "httpOutput",
  "config": {
    "includeOnly": "/google.pubsub.v1.Publisher/Publish"
  }
}
```

A local replay has no responder of its own, so it compares the publishes only when you give it that test config and the directory the mock wrote its observed output to:

```bash
proxymock mock --in proxymock/recording --out proxymock/results/mocked --map 18085=localhost:8085 --no-passthrough
PUBSUB_EMULATOR_HOST=localhost:18085 ./your-service
proxymock replay --in proxymock/recording --test-against http://localhost:8080 \
  --test-config publish-check --mocks-out proxymock/results/mocked
```

A service that now publishes `order.placed` where the recording has `order.created` then fails the replay with an `ARGUMENT` difference on `attributes.eventType`. Without `--mocks-out` the assertion is reported as not evaluated and the replay can pass. A field whose recorded values differ from message to message, such as an order ID or an amount, is not compared, as described in [how calls are compared](../../reference/configuration/assertions/httpoutput.md#how-calls-are-compared).

Two things to know before you rely on the subscription:

- The service receives the messages that were recorded on its subscription, not the ones it publishes during the replay. The mock times them from the moment the service first opens its stream, at the recorded gaps, whether or not the replay has sent the request that published them yet. A change that makes the service publish different data still delivers the recorded data, so compare what it published with `httpOutput`, as shown above.
- The subscription has to be in the recording. When the service subscribed while you recorded, the mock has its messages. A recording of the publisher alone has no `StreamingPull` for the subscription, so the service receives nothing during the replay, even though the replay of its requests can pass.

The mock serves each recorded message once per run. To serve them several times or faster than recorded, use [`--pubsub-passes`](#serve-more-than-the-recorded-volume) and [`--pubsub-gap-multiple`](#deliver-faster-or-slower-than-recorded). In your cluster, a replay of a snapshot that holds the service's Pub/Sub calls has the Speedscale responder answer them the same way.

The [Pub/Sub round trip lab](https://github.com/speedscale/mock-lab/tree/main/labs/pubsub-roundtrip) in mock-lab runs this option end to end with a Go service that publishes orders to a topic and processes them from a subscription on the same topic.

### Option 2: Drive messages into Pub/Sub {#drive-pubsub-from-a-recording}

Your service does not run in this option. The replay reads the `Publish` calls it recorded and publishes the same messages to Pub/Sub itself, so the topic, and every subscriber behind it, gets the traffic your service sent, at the volume you choose.

```mermaid
flowchart LR
  rec[(Recording)] -->|recorded Publish calls| replay[proxymock replay with republishPublishes]
  replay -->|one Publish per message, for each vUser| topic[(Topic in Pub/Sub or the emulator)]
  topic --> subA[Subscriber]
  topic --> subB[Subscriber]
```

Create the target topic and a subscription on it, then save a test config that turns on [`republishPublishes`](#load-from-a-publisher) and maps the recorded topic to the target, with full names. This one publishes to the emulator:

```json
{
  "id": "publisher-load",
  "generator": {
    "pubsub": {
      "republishPublishes": true,
      "emulatorHost": "localhost:8085",
      "topics": {
        "projects/shop/topics/orders": "projects/shop/topics/orders-load"
      }
    }
  }
}
```

Save it as `proxymock/testconfigs/publisher-load.json` and replay only the publisher's calls:

```bash
proxymock replay --in proxymock/recording --test-config publisher-load \
  --tests-filter '(location CONTAINS "google.pubsub.v1.Publisher") OR (location CONTAINS ":publish")' \
  --vus 2 --times 3
```

Each message in the recorded calls becomes one `Publish` of the same data, attributes and ordering key, however the client library batched them. A recording of five published messages replayed by two vUsers three times sends 30 publishes, and a subscription on the target topic receives 30 messages, six copies of each. The report shows them under `/google.pubsub.v1.Publisher/Publish`, with the time Pub/Sub took to accept each one, and a message Pub/Sub refuses fails its request. The replay does not wait for the subscribers, so watch them in Cloud Monitoring, or pull the subscription, to see whether they kept up.

To publish to a project instead of the emulator, leave out `emulatorHost` and give the replay credentials with `pubsub.topics.publish` on each target topic, as described in [credentials and endpoint](#credentials-and-endpoint). A recorded topic with no entry in `topics` is published to as recorded, so map every topic before you point a replay at a production project. Every vUser publishes the same messages, so when the subscribers deduplicate on a field, give each message its own value with a [`pubsub_message`](#give-every-vuser-its-own-keys) transform. The full rules are in [load Pub/Sub from a publisher's recording](#load-from-a-publisher).

### In your cluster {#client-recording-in-your-cluster}

The steps above use proxymock on your machine. The same two options run in Kubernetes: the Speedscale sidecar records your service where it runs, and Speedscale cloud replays the snapshot in the cluster, with the Speedscale responder in place of Pub/Sub.

```mermaid
flowchart LR
  subgraph cluster[Your cluster]
    gen[Speedscale generator] -->|recorded requests| svc[Your service with the sidecar]
    svc -->|Publish, StreamingPull, Acknowledge| resp[Speedscale responder, in place of Pub/Sub]
  end
  snap[(Snapshot in Speedscale cloud)] --> gen
  snap --> resp
```

**1. Record your service with the sidecar.** Add the inject annotation to its deployment:

```yaml
metadata:
  annotations:
    sidecar.speedscale.com/inject: "true"
```

Against Pub/Sub itself the calls go over TLS to `pubsub.googleapis.com:443`, so also [turn on outbound TLS interception](../../getting-started/installation/sidecar/tls.md). An emulator is reached in plaintext and needs nothing more. Send the service the requests that make it publish, then restart it, so that its `StreamingPull` stream ends and the sidecar writes it:

```bash
kubectl rollout restart deployment/orders-loop
```

When the pod stops, the sidecar waits up to 10 seconds for the service to close its connections, so the stream is written with every message the service received. In the **Traffic** viewer, the service shows its inbound requests and its calls to Pub/Sub, including the `StreamingPull` stream:

![The Traffic viewer for orders-loop, with its inbound POST /orders requests and its Publish, StreamingPull, Acknowledge and ModifyAckDeadline calls to Pub/Sub](./google-pubsub/traffic.png)

**2. Create a snapshot** of the time you recorded, from the Traffic viewer's **Save** button or with speedctl:

```bash
speedctl create snapshot --name orders-loop --service orders-loop --start 30m
```

The requests your service received become the snapshot's tests, and its Pub/Sub calls become its mocks.

![The orders-loop snapshot, with five POST /orders requests as tests and the service's calls to the Pub/Sub emulator as mocks](./google-pubsub/snapshot.png)

**3. Option 1: replay the snapshot against your service.** Start a replay of the snapshot on the service's workload from the dashboard's **Replay** button, or with speedctl:

```bash
speedctl infra replay orders-loop -n pubsub-roundtrip --snapshot-id <snapshot-id> --test-config-id regression
```

The replay restarts your service with the responder in place of Pub/Sub, and the responder answers its calls as the [mock](#run-against-the-mock) does: it accepts each `Publish` with a new message ID, sends the recorded messages on the service's `StreamingPull` stream, and answers its acknowledgements. To deliver the messages faster or more than once, set [`gapMultiple`](#deliver-faster-or-slower-than-recorded) and [`passes`](#serve-more-than-the-recorded-volume) under `responder.pubsub` in the test config.

The report compares each response your service returned with the recording. Its **Mocked Responses** tab lists the Pub/Sub calls the responder answered:

![The Mocked Responses tab of a passed replay of orders-loop, with the five Publish calls and the Acknowledge and ModifyAckDeadline calls the responder answered](./google-pubsub/report.png)

To compare what the service published with the recording, add the [`httpOutput`](../../reference/configuration/assertions/httpoutput.md#google-pubsub-publishes) assertion shown in [option 1](#run-against-the-mock) to the test config. In the cluster the responder records what the service published, so no other setting is needed.

**4. Option 2: drive messages into Pub/Sub** from the same recording. Create the snapshot with the publisher's calls as its tests, then replay it with a test config that turns on [`republishPublishes`](#load-from-a-publisher), as in [option 2](#drive-pubsub-from-a-recording):

```bash
speedctl create snapshot --name orders-publishes --service orders-loop --start 30m \
  --tests-filter '(location CONTAINS "google.pubsub.v1.Publisher") OR (location CONTAINS ":publish")'
```

Replay it with that test config as described in [replay in your cluster](#replay-in-your-cluster). The generator publishes from the cluster with the credentials described in [credentials and endpoint](#credentials-and-endpoint), such as Workload Identity on GKE.

The [Pub/Sub round trip lab](https://github.com/speedscale/mock-lab/tree/main/labs/pubsub-roundtrip) has Kubernetes manifests that run its service and the Pub/Sub emulator in a cluster for these steps.

## Record a subscriber in your cluster

eBPF capture and the legacy sidecar record a subscriber's `StreamingPull` with no extra setting, including the messages it received. Check that the recording holds `/google.pubsub.v1.Subscriber/StreamingPull` calls with messages before you create a snapshot from it.

A recording that holds the subscriber's `Acknowledge` and `ModifyAckDeadline` calls but no `StreamingPull` was made with `GRPC_STREAMING_ENABLED=false` set on goproxy. That setting selects the older writer, which drops a stream the client cancels, and a subscriber always ends its `StreamingPull` that way. Remove it and record again.

## Mock a Pub/Sub subscriber

When the service under test is a Pub/Sub subscriber, `proxymock mock` and the Speedscale responder answer its subscriber calls from the messages recorded for its subscription, so it runs with no Google Cloud project and no emulator. The Google client libraries call Pub/Sub over gRPC, and a high-level subscriber opens a bidirectional `StreamingPull` stream and acknowledges messages with separate unary `Acknowledge` and `ModifyAckDeadline` calls. Its keepalives, lease extensions and acknowledgement batches differ on every run, so the mock does not match these calls by signature.

Record the subscriber with proxymock, which records `StreamingPull` streams, including the long-lived streams a subscriber keeps open and ends by cancelling (see [long-lived gRPC streams](/proxymock/grpc/long-lived-streams/)). Cloud capture records it the same way, as described in [record a subscriber in your cluster](#record-a-subscriber-in-your-cluster). Then run the mock with the same mapping you recorded with, as for any [gRPC dependency](/proxymock/grpc/mock-a-grpc-dependency/). With the emulator, set `PUBSUB_EMULATOR_HOST` to the mapped port.

| Call | What the mock does |
|---|---|
| `StreamingPull` | Matches the stream by the subscription in its first request only. Pushes the messages recorded for that subscription, with their data, attributes, ordering key and message ID, at the pace they arrived in the recording. Then keeps the stream open until the client cancels it. |
| `Pull` | Answers from the same recorded messages, up to `max_messages`, and returns an empty response once none are left. |
| `Acknowledge` | Ends the delivery of each ack ID the mock handed out, and answers success whatever the ack IDs. |
| `ModifyAckDeadline` | Extends the ack deadline of each delivery, or redelivers it when the deadline is 0 seconds (a nack), and answers success whatever the ack IDs. |
| `Publish` | Answered by topic, see [mock a publisher](#mock-a-pubsub-publisher). |
| Other subscriber calls such as `GetSubscription` | Matched by signature, like any other gRPC call. |

The mock answers the four subscriber calls this way for a Pub/Sub host once the recording holds at least one of them for that host.

The mock uses the messages of every recorded `StreamingPull` and `Pull` call for the subscription, in the order they were recorded, including streams recorded as several parts and streams the client cancelled. Each message is sent once at its first recorded delivery, however many times it was delivered in the recording, because the mock redelivers what your subscriber nacks or lets expire. Use `proxymock mock --grpc-streaming-immediate` to send the messages without the recorded gaps.

A recording does not need every part of a stream. A snapshot filtered down to one message, for example with a full text filter on its message ID, keeps only the part that delivered it, and the mock serves that part alone. A part recorded after the stream opened does not hold the subscription name in its messages, so the mock reads it from the `x-goog-request-params` header, which the Google client libraries send and capture repeats on every part. The first message of such a part is sent as long after the part's start as it was recorded. A later part from a client that does not send that header is served only together with the first part of its stream.

The mock honors the `max_outstanding_messages` and `max_outstanding_bytes` that the client sends in its first `StreamingPull` request. It stops sending while the messages it sent and the client has not acknowledged reach either limit, and splits a recorded response when only part of it fits. An acknowledgement frees room whether it arrives on the stream or as an `Acknowledge` call, and so does a nack, which is a `ModifyAckDeadline` of 0 seconds. A lease extension frees nothing, and neither does a keepalive.

Current Google client libraries send a keepalive on the stream every 30 seconds and reopen the stream when Pub/Sub does not answer it. A client that works this way sends `protocol_version` 1 in its first request. The mock answers each keepalive of such a client with a response that holds no messages, so the stream stays open through a quiet spell in the recording. When a subscriber does reopen its stream, the wait before the next message does not start over. The message is due as long after the previous one as it was recorded, on whichever stream it goes out.

Each recorded message is sent once per mock instance and subscription, unless you [serve more than the recorded volume](#serve-more-than-the-recorded-volume). Two subscribers on the same subscription share the recorded messages, as they share a real subscription, instead of both receiving all of them. A `Pull` takes from the same messages, so it gets only what the streams have not taken. Restart or reload the mock to send the messages again.

When the recording holds a subscriber call for the Pub/Sub host, a `StreamingPull` for a subscription with no recorded `StreamingPull` or `Pull` call returns `NOT_FOUND`. A `Pull` for such a subscription goes to the normal gRPC match instead, which can answer it from a `Pull` recorded by an older release. A subscription whose recordings hold no messages keeps its stream open and answers `Pull` with an empty response. When the recording holds no subscriber call for the host at all, such as a recording of a publisher alone, the subscriber calls are matched by signature like any other gRPC call. With `--no-passthrough` they find no match and fail, so the subscriber receives nothing.

Every call is saved to the mock's observed output as a match or a miss. A `StreamingPull` is saved when the stream ends, with the requests the client sent and the messages the mock sent.

The mock does not simulate exactly-once delivery.

### Change what a message delivers {#change-a-delivered-message}

Response transforms apply to the recorded messages before the mock sends them, so a subscriber can be tested with data the recording does not hold. A message's `data` is usually JSON inside the protobuf response, so the chain has one `json_path` step to reach the data and another to reach the field in it. This one changes `status` in the first message of a `StreamingPull` recording:

```json
{
  "filters": {
    "filters": [{ "include": true, "detectedLocation": "/google.pubsub.v1.Subscriber/StreamingPull" }]
  },
  "extractor": { "type": "res_body" },
  "transforms": [
    { "type": "json_path", "config": { "path": "messages.0.1:LEN.2:LEN.1:LEN" } },
    { "type": "json_path", "config": { "path": "status" } },
    { "type": "constant", "config": { "new": "CANCELLED" } }
  ]
}
```

You do not need to write the paths yourself. In the snapshot's **Traffic** tab, open the `StreamingPull` response, select the pencil beside `data` and choose **Modify a field inside...**. See [modify a field](../capture/bodies.md#modify-a-grpc-field).

- A path names a message by its place in one recording. A chain applies to every recording its filters match, so add a filter that only the recording you want matches when there are several, such as the parts of a long stream.
- `1:LEN` is the list of received messages. A response that delivered several has a position after it: `messages.0.1:LEN.2.2:LEN.1:LEN` is the data of the third.
- The transforms run once for each recording, when the subscription is first served. A redelivery sends the same changed message, and so does each pass when you [serve more than the recorded volume](#serve-more-than-the-recorded-volume).
- A chain with a REST `:pull` filter changes the answer to a REST client. Those changes do not carry over when the same recording is served to a gRPC subscriber.

### Redelivery

The mock redelivers a message the way Pub/Sub does when no retry policy is set:

- A nack, which is a `ModifyAckDeadline` of 0 seconds on the stream or as a unary call, redelivers the message at once.
- A message left unacknowledged past its ack deadline is redelivered. That includes a message outstanding on a stream the client cancelled or the mock dropped.
- A redelivery has a new ack ID and the next `delivery_attempt`, counting the first delivery as 1. The message itself, its message ID included, is unchanged.
- An ack with the old ack ID no longer ends the redelivered message.

The ack deadline of a `StreamingPull` delivery is the `stream_ack_deadline_seconds` of the stream. A `ModifyAckDeadline` with more than 0 seconds extends it from the time it arrives. A `Pull` delivery has the Pub/Sub default deadline of 10 seconds, because the subscription's own deadline is not in the recording.

Redelivery lets a recording test your subscriber's retry path, a poison message it keeps nacking, and the dead-letter handling it does itself. The mock has no dead-letter topic of its own.

### Message ordering

When the recorded subscription had message ordering turned on, the mock follows Pub/Sub's ordering-key rules for messages that carry an ordering key:

- A key stays on the `StreamingPull` stream it was first sent on while that stream is open. Messages with that key wait for that stream, even when another stream on the subscription has room, and messages with other keys go to whichever stream asks. A `Pull` does not take a key a stream holds. When the stream ends, its keys go to the next stream or `Pull` that asks.
- When a message is redelivered after a nack or an expired ack deadline, every message with the same key that was sent after it is redelivered too, in the order they were first sent, including messages already acknowledged. Messages with other keys are not affected.

The mock reads whether ordering was on from the subscription properties that Pub/Sub sends on `StreamingPull` responses. A subscription recorded only with `Pull` or REST `:pull` calls has no such properties, so its messages are delivered without the ordering-key rules, as on a subscription without ordering. Each message keeps its ordering key either way.

Messages always go out in the order they were recorded. Without ordering, two streams on the subscription can each receive messages with the same key, as they can from Pub/Sub.

### Faults and chaos

The test config's [chaos rules](../../concepts/chaos.md) and the [`proxymock mock --fault`](../../reference/proxymock-cli-reference.md#mock) rules apply to `StreamingPull`, `Pull`, `Acknowledge`, `ModifyAckDeadline` and `Publish`. A rule sees each unary call once, and each `StreamingPull` once when the stream opens:

| Effect | Unary call | `StreamingPull` |
|---|---|---|
| Latency | Delays the response. | Delays every message the stream sends. |
| Status code | Fails the call with the gRPC code a client reads from that HTTP status: 429, 502, 503 and 504 are `UNAVAILABLE`, 401 is `UNAUTHENTICATED`, 403 is `PERMISSION_DENIED`, 404 is `UNIMPLEMENTED`, 400 is `INTERNAL`, and others are `UNKNOWN`. | Ends the stream with that code before it sends anything. |
| No response | Leaves the call unanswered until the client gives up. | Keeps the stream open without sending anything. |
| Connection refuse, reset or stall | Faults the connection before anything is answered. | Faults the connection before anything is sent. |
| Connection drop | Sends part of the response, then cuts the connection. | Sends the first message, then cuts the connection. |

A call a fault stops changes nothing: a failed `Acknowledge` leaves its messages outstanding, and a failed `Pull` or `StreamingPull` hands nothing out. A message the mock sent before it dropped the connection stays outstanding until its ack deadline passes, and is then redelivered. Body, header, payload and bandwidth effects do not apply to Pub/Sub calls. Each perturbed call is marked in the observed output, as any other chaos is.

For example, this fails one `Acknowledge` in four with `UNAVAILABLE`, so your subscriber has to retry its acks:

```bash
proxymock mock --in proxymock/recorded-<timestamp> --fault 'Acknowledge:rate=1/4'
```

### Serve more than the recorded volume

By default the mock sends each recorded message once. To load test a subscriber offline, with no Google Cloud project and no emulator, serve the recorded messages several times or without end:

```bash
proxymock mock --in proxymock/recorded-<timestamp> --pubsub-passes 10
```

`--pubsub-passes` takes a whole number, or `loop` to start again each time the messages run out. In a test config, set `responder.pubsub`:

```json
{
  "responder": {
    "pubsub": {
      "passes": 10
    }
  }
}
```

Set `"loop": true` instead of `passes` to serve without end. A `--pubsub-passes` flag wins over the test config.

The first pass sends the messages as recorded. Every later pass sends them with new ack IDs and new message IDs, so a subscriber that deduplicates on the message ID processes them again. Each pass keeps the recorded gaps between messages unless you also use `--grpc-streaming-immediate`. A subscriber that deduplicates on a field inside the message data still sees the recorded data on every pass.

### Deliver faster or slower than recorded

The mock sends each `StreamingPull` delivery after the gap recorded before it. To replay the deliveries at a different speed, multiply every recorded gap:

```bash
proxymock mock --in proxymock/recorded-<timestamp> --pubsub-passes loop --pubsub-gap-multiple 0.5
```

A multiple of `0.5` delivers twice as fast as recorded, `2` delivers at half speed, and `1` keeps the recorded pace. The multiple applies to every pass, including `loop`. In a test config, set `gapMultiple` next to `passes`, which also works for a replay in your cluster:

```json
{
  "responder": {
    "pubsub": {
      "loop": true,
      "gapMultiple": 0.5
    }
  }
}
```

The multiple must be a number greater than zero, and the test config validation rejects `0`, negative numbers, `NaN` and `Infinity`. A `--pubsub-gap-multiple` flag wins over the test config. `--grpc-streaming-immediate` wins over the multiple and sends each delivery as soon as the subscriber's flow control allows. A latency from a chaos or fault rule is added after the gap is scaled, so `--pubsub-gap-multiple 0.5` with a 400ms latency turns a recorded 600ms gap into 700ms. The multiple paces Pub/Sub `StreamingPull` only, not other gRPC streams.

## Mock a Pub/Sub publisher

When the service under test publishes to Pub/Sub, the mock answers its `Publish` calls by topic instead of by signature. A client library batches messages by count, size and delay, and messages often carry timestamps or IDs, so a signature match of the whole request would miss.

The mock answers a `Publish` to any topic that the recording holds a `Publish` to on the same host. It returns a new message ID for each message, whatever the messages hold and however they are batched. A `Publish` to a topic the recording never published to is matched by signature, like any other gRPC call.

The mock refuses a `Publish` that Pub/Sub would refuse, with `INVALID_ARGUMENT`, and publishes none of its messages:

- no messages, or more than 1,000
- a request larger than 10 MB (10,000,000 bytes), the `request_size` limit that the client libraries batch under
- a message with neither data nor attributes
- more than 100 attributes on a message, an attribute key that is empty, starts with `goog` (other than the `googclient_` keys the client libraries add) or is longer than 256 bytes, or an attribute value longer than 1,024 bytes

Where Pub/Sub's error message is known, the mock uses the same wording. It does not check messages against a topic's schema, because the schema is not in the recording.

A message can be as large as Pub/Sub allows, although a recording keeps at most about 256 KiB of a gRPC message. A published message too large to keep is saved to the observed output without its body, as a partial call that still carries its message ID.

Each published message is saved to the observed output as its own `Publish` call, with that one message and its message ID, so a comparison with the recording sees messages instead of batches. The call is tagged with `pubsubTopic`, `pubsubMessageId`, and `pubsubPublishCall`, which the messages of one batch share.

## Catch a publisher regression

When the service under test publishes, its `Publish` calls are outbound calls, so a replay mocks them. With the [`httpOutput` assertion](../../reference/configuration/assertions/httpoutput.md#google-pubsub-publishes) in the test config, the replay also compares what the service published with the recording.

It compares each published message on its own, grouped by topic, so a client library that batches the messages differently is not a difference. A REST `:publish` is compared the same way, under the same topic, so a publisher that moved between the REST API and gRPC is compared too. JSON data is compared field by field, along with each attribute and the ordering key. A field that has the same value in every recorded message is compared, so a changed currency or event type is reported on its field, such as `data.currency` or `attributes.eventType`. A field whose recorded values differ from message to message, such as an order ID, an amount or a timestamp, is not compared, so a publisher that sends the wrong amount for each order is not caught. A message sent to another topic, or one fewer message than recorded, is reported too.

To compare only one topic, set `includeOnly` to its endpoint:

```json
{
  "type": "httpOutput",
  "config": {
    "includeOnly": "/google.pubsub.v1.Publisher/Publish/projects/shop/topics/orders"
  }
}
```

## Drive a subscriber by republishing

When the service under test is a subscriber, replaying its recorded calls to Pub/Sub would pull from the live subscription instead of feeding your service. Republish mode turns each message a recorded `StreamingPull` or `Pull` call received into a `Publish` of the same data, attributes and ordering key to the subscription's topic. Your subscriber then receives the messages again and acknowledges them itself.

The recorded `Acknowledge`, `ModifyAckDeadline` and other subscriber calls are not replayed, because your subscriber makes them. `Publish` calls your service made still replay as gRPC, unless [`republishPublishes`](#load-from-a-publisher) is on too.

Each message is one request on the report, shown as `/google.pubsub.v1.Publisher/Publish` with the topic it went to. The latency is the time Pub/Sub took to accept the message, not the time your subscriber took to process it. A message Pub/Sub refuses fails the request.

Whether your subscriber kept up is measured separately, from the subscription's Cloud Monitoring metrics and from your subscriber's own acks. See [Check that the subscriber kept up](#check-that-the-subscriber-kept-up).

### Turn on republish

Add `generator.pubsub` to the test config:

```json
{
  "generator": {
    "pubsub": {
      "republish": true
    }
  }
}
```

The topic is looked up from the subscription with `GetSubscription`, so the replay's credentials need `pubsub.subscriptions.get` on the subscription and `pubsub.topics.publish` on the topic. To publish to another topic, or when the replay cannot read the subscription, map the subscription to a topic with full names:

```json
{
  "generator": {
    "pubsub": {
      "republish": true,
      "subscriptionTopics": {
        "projects/shop/subscriptions/orders-worker": "projects/shop-staging/topics/orders"
      }
    }
  }
}
```

### Credentials and endpoint

Without credentials in the test config, the replay uses Application Default Credentials, such as Workload Identity on GKE or `gcloud auth application-default login` on your machine.

To use a service account key, store the key file in a secret and reference it in `credentialsJson`. Speedscale mounts the secret into the generator, so it only has to exist in the namespace of the workload you replay. Do not paste the key itself, because a literal value is stored with the test config:

```json
{
  "generator": {
    "pubsub": {
      "republish": true,
      "credentialsJson": "${{secret:pubsub-replay/key.json}}"
    }
  }
}
```

With proxymock you can set `credentialsFile` to the path of a key file on your machine instead. Service account, authorized user, impersonated service account and external account files are accepted.

Set `endpoint` to a `host:port` such as `us-east1-pubsub.googleapis.com:443` to publish through a regional endpoint.

### Replay into the Pub/Sub emulator

Set `emulatorHost` to the emulator's `host:port`, or set the `PUBSUB_EMULATOR_HOST` environment variable as the Google client libraries do. The emulator is reached in plaintext without credentials, and `emulatorHost` wins over `endpoint`. Create the topic and the subscription in the emulator before the replay starts, as your subscriber's own setup would.

### Replay in your cluster

**1. Choose the subscriber's calls as the replay's tests** when you create the snapshot. A subscriber's calls to Pub/Sub are outbound, so a replay mocks them by default:

```bash
speedctl create snapshot --name orders-worker --service orders-worker --tests-filter '(location CONTAINS "google.pubsub.v1.Subscriber")'
```

In the dashboard, open the snapshot's **Traffic** tab and use **Choose replay tests** instead. [Choose What a Replay Tests](../../proxymock/guides/choose-replay-tests.md) covers the filter syntax.

**2. Replay the snapshot** with a test config that turns on republish. Leave Pub/Sub unmocked with `--mock-except`, so your subscriber reads the republished messages from Pub/Sub, while its other dependencies, such as its database and the HTTP services it calls, stay mocked:

```bash
speedctl infra replay orders-worker --snapshot-id <snapshot-id> --test-config-id <test-config-id> --mock-except 'host:pubsub.googleapis.com'
```

Use the host your subscriber recorded, such as `us-east1-pubsub.googleapis.com` for a regional endpoint. Add `--dry-run-mocks` to print which services the replay will mock before you run it. [Controlling Outbound Mocks](../replay/via-speedctl.md#controlling-outbound-mocks) covers the selector syntax.

Keep the other dependencies mocked to catch regressions. A republished message passes when Pub/Sub accepts it, whatever your subscriber then does with it. The report's Pub/Sub metrics show whether your subscriber acked the messages, but what it did with them is visible only in the calls it makes downstream. The [`httpOutput` assertion](../../reference/configuration/assertions/httpoutput.md) compares those calls with the recording, and it needs the responder that `--no-mocks` turns off.

### Replay locally with proxymock

Run your subscriber against the emulator or a test project, then replay the recorded deliveries with a test config that turns on republish:

```bash
PUBSUB_EMULATOR_HOST=localhost:8085 proxymock replay --in proxymock/recorded-<timestamp> --tests-filter '(location CONTAINS "google.pubsub.v1.Subscriber")' --test-config pubsub-republish
```

See [test configs](../../proxymock/guides/test-configs.md) for where `pubsub-republish` lives.

### Check that the subscriber kept up

After the last message is published, the replay waits for the subscription's backlog to drain before the report closes, so acks that arrive late still count. The wait ends as soon as Cloud Monitoring shows no undelivered messages in a sample taken after the last publish, or after `drainTimeout`. Cloud Monitoring publishes Pub/Sub samples a minute or more late, so expect the wait to take at least that long.

The report then gets the subscription's Cloud Monitoring metrics for the replay. They are read with the replay's own credentials, which need `monitoring.timeSeries.list` (in `roles/monitoring.viewer`) on the subscription's project:

| Metric | What it measures |
|---|---|
| `pubsubBacklogMax` | The most undelivered messages on the subscription during the replay |
| `pubsubBacklogEnd` | Undelivered messages when the replay ended |
| `pubsubOldestUnackedAgeMax` | The longest any message waited unacked, in seconds |
| `pubsubAckRate` | Acks per second, over the minutes the subscription acked messages |
| `pubsubExpiredAckDeadlineCount` | Ack deadlines that expired during the replay |
| `pubsubSubscriptionAckLatencyP95` | The subscription's ack latency p95 in its worst minute, in milliseconds |

These metrics count every message on the subscription, including any backlog from before the replay and messages from other publishers on the same topic.

The emulator has no Cloud Monitoring metrics. When the replay publishes to the emulator, or its credentials cannot read Cloud Monitoring, the report says so in a replay event and the replay carries on without these metrics. Without them there is no backlog to watch, so the replay waits for the ack window after the last publish instead.

Where your subscriber's own Pub/Sub calls are captured with the replay, each republished message is also checked. The message ID Pub/Sub gave it is followed through your subscriber's `StreamingPull` or `Pull` delivery to its ack, whether the ack went on the stream or as an `Acknowledge` call:

| Metric | What it measures |
|---|---|
| `pubsubRepublishedCount` | Messages Pub/Sub accepted |
| `pubsubAckedPct` | Republished messages acked within the ack window |
| `pubsubUnackedCount` | Republished messages not acked within the ack window, late acks included |
| `pubsubAckLatencyP50`, `pubsubAckLatencyP95`, `pubsubAckLatencyMax` | Time from delivery to ack, in milliseconds |
| `pubsubRedeliveryCount` | Deliveries of a republished message after its first |

With proxymock, pass `--mocks-out` with the directory `proxymock mock` wrote while your subscriber ran through it, and the replay reads your subscriber's calls from there. In your cluster, the report sees only the calls that went through the responder, so with Pub/Sub left out of mocking the messages are not checked one by one. The report says so in a notice, and the Cloud Monitoring metrics are the measure there.

Set how long your subscriber has to ack each message, and how long the replay waits for the backlog to drain:

```json
{
  "generator": {
    "pubsub": {
      "republish": true,
      "ackWindow": "30s",
      "drainTimeout": "2m"
    }
  }
}
```

`ackWindow` defaults to one minute. `drainTimeout` defaults to five minutes, and `0s` turns the wait off.

A message not acked within the ack window adds a warning to the report. When your subscriber's calls were not captured, the warning comes from the subscription's oldest unacked message instead: it fires when a message waited longer than the ack window. To fail the replay instead of warning, add a goal on the metric:

```json
{
  "rules": [
    { "metricName": "pubsubUnackedCount", "type": "TOO_HIGH", "value": 0, "action": "ALERT" },
    { "metricName": "pubsubBacklogEnd", "type": "TOO_HIGH", "value": 0, "action": "ALERT" },
    { "metricName": "pubsubAckLatencyP95", "type": "TOO_HIGH", "value": 500, "action": "ALERT" }
  ]
}
```

In a replay that republished messages, a goal on a Pub/Sub metric the replay could not measure fails as not measured, so a subscriber whose acks nobody saw cannot pass. With proxymock without `--mocks-out`, such a goal is listed as not evaluated, with the reason.

### Load test a subscriber

A virtual-user stage with no request delay publishes as fast as it can. Set the stage's request delay to `RECORDED` to preserve the gaps between recorded deliveries or use `MULTIPLE` to scale them. A multiple of `0.5` halves every gap. Raise the number of vUsers to increase volume. Each vUser publishes the entire recording again. With proxymock, use `--vus` for concurrency or `--times` for repetitions. See [Pace and load](../../proxymock/message-brokers/test-a-consumer.md#pace-and-load).

To find the rate your subscriber can sustain, raise the load until the backlog stops draining. Goals on `pubsubBacklogEnd`, `pubsubOldestUnackedAgeMax` or `pubsubAckLatencyP95` fail the replay at the point your subscriber falls behind.

Messages that share an ordering key are published in recorded order within one vUser. Pub/Sub delivers them in order only when the subscription has message ordering turned on.

### Give every vUser its own keys

Every vUser republishes the same data. A subscriber that deduplicates on a business key, such as an order ID, then skips the copies and does less work than it would in production, so the load test looks better than it should. Add a transform that rewrites the key in each message with the [`pubsub_message`](../transformation/extractors/pubsub_message.md) extractor:

```json
{
  "filters": {
    "filters": [{ "include": true, "detectedLocation": "/google.pubsub.v1.Publisher/Publish", "operator": "CONTAINS" }]
  },
  "extractor": {
    "type": "pubsub_message",
    "config": { "field": "data" }
  },
  "transforms": [
    { "type": "json_path", "config": { "path": "orderId" } },
    { "type": "rand_string", "config": { "pattern": "ord-[a-z0-9]{12}" } }
  ]
}
```

`pubsub_message` hands the message's data to `json_path`, which reaches the `orderId` field, and `rand_string` gives every published message a new value. To rewrite an attribute instead, set `name` to its key. The same extractor works on the `Publish` calls a publisher recorded.

Republished messages get new message IDs and publish times. Exactly-once delivery is not simulated.

## Load Pub/Sub from a publisher's recording {#load-from-a-publisher}

A publisher's recording can drive load into Pub/Sub itself: to load a topic and the subscriptions behind it, or to see how fast a project accepts messages. With `republishPublishes`, each message a recorded `Publish` or REST `:publish` call sent becomes one `Publish` of the same data, attributes and ordering key, sent with the replay's credentials instead of the recorded token. A client library batch of 100 messages becomes 100 requests on the report, each shown as `/google.pubsub.v1.Publisher/Publish` with the topic it went to and the time Pub/Sub took to accept it. A message Pub/Sub refuses fails the request.

Add `generator.pubsub` to the test config, and map each recorded topic you want to move with full names:

```json
{
  "generator": {
    "pubsub": {
      "republishPublishes": true,
      "topics": {
        "projects/shop/topics/orders": "projects/shop-staging/topics/orders"
      }
    }
  }
}
```

A topic that is not mapped is published to as recorded, so check the mapping before you point a replay at a production project. A short name such as `orders` is refused when the test config is validated. The [credentials, endpoint](#credentials-and-endpoint) and [emulator](#replay-into-the-pubsub-emulator) settings are the same as for republishing deliveries, and the credentials need `pubsub.topics.publish` on each topic.

Choose the publisher's calls as the replay's tests:

```bash
proxymock replay --in proxymock/recorded-<timestamp> --tests-filter '(location CONTAINS "google.pubsub.v1.Publisher") OR (location CONTAINS ":publish")' --test-config pubsub-publisher-load
```

In your cluster, create the snapshot with the same `--tests-filter`.

What is republished:

- A publish that Pub/Sub refused in the recording is skipped. The client library's retry was recorded as a call of its own, and that one is republished.
- Other publisher calls, such as `GetTopic`, are not replayed.
- A `Publish` that was recorded without its messages is left out of the replay, and the replay reports it.
- The publishes are not measured as deliveries: the report has no Pub/Sub ack metrics for them, and the replay does not wait for a backlog to drain. Watch the subscriptions behind the topic in Cloud Monitoring.

vUsers, `--vus`, `--times` and request delay set the volume and pace, as in [load test a subscriber](#load-test-a-subscriber). Every vUser republishes the same messages, so add a [`pubsub_message`](#give-every-vuser-its-own-keys) transform when the subscribers deduplicate on a key. Messages that share an ordering key are published in recorded order within one vUser.

`republish` and `republishPublishes` are independent. Turn both on to replay a service that receives and publishes, such as a worker that publishes a result for each message it handles.

## REST clients

A client on the Pub/Sub REST API, such as the PHP library without its gRPC extension, calls custom methods over HTTP instead of gRPC. Capture records each call as HTTP with JSON bodies, in which message `data` is base64. The mock and republish read these calls as the gRPC calls they stand for:

| REST call | Same as | What the mock does |
|---|---|---|
| `POST /v1/projects/*/subscriptions/*:pull` | `Pull` | Answers from the messages recorded for the subscription in the path, up to `maxMessages`. |
| `POST /v1/projects/*/subscriptions/*:acknowledge` | `Acknowledge` | Ends the delivery of each ack ID, and answers `{}` whatever the ack IDs. |
| `POST /v1/projects/*/subscriptions/*:modifyAckDeadline` | `ModifyAckDeadline` | Extends each delivery, or redelivers it when `ackDeadlineSeconds` is 0, and answers `{}`. |
| `POST /v1/projects/*/topics/*:publish` | `Publish` | Answers a publish to a recorded topic with a new message ID for each message. |

The mock answers these calls for a Pub/Sub host once the recording holds a subscriber call, REST or gRPC, for that host. REST and gRPC calls share the recorded messages. A subscription recorded over REST serves a gRPC subscriber, a subscription recorded over gRPC serves a REST one, and each message is handed out once across both, as described in [mock a subscriber](#mock-a-pubsub-subscriber). A topic recorded with either API answers a publish on the other.

A pull that finds no message ready waits up to one second for a nacked or expired message to come back before it answers `{}`, as Pub/Sub holds an idle pull open. A pull with `returnImmediately` set answers at once.

The mock refuses a request Pub/Sub would refuse with the REST error Pub/Sub sends. A pull with `maxMessages` of 0, for example, gets HTTP 400 with `"status": "INVALID_ARGUMENT"`, and so does a publish that breaks one of the [publish limits](#mock-a-pubsub-publisher). A pull of a subscription with no recorded `:pull`, `Pull` or `StreamingPull` call, and a publish to a topic never published to, are matched by signature like any other HTTP request.

The mock answers these calls through the same path as any HTTP match, so response transforms and chaos rules apply to them. A fault that fails a pull leaves its messages outstanding until their ack deadline passes, 10 seconds for a pull, and then redelivers them.

Each REST call is saved to the observed output as one call. A REST publish is tagged `pubsubTopic` and `pubsubMessageId`, which lists the message IDs the mock returned, separated by commas. Unlike a gRPC `Publish`, it is not split into one call per message, so [`httpOutput`](#catch-a-publisher-regression) compares the whole call with the recorded one.

To drive a REST subscriber by republishing, choose its `:pull` calls as the replay's tests. Their messages are republished as gRPC `Publish` calls, like the messages of a recorded `Pull`, and its `:acknowledge` and `:modifyAckDeadline` calls are left to your subscriber:

```bash
speedctl create snapshot --name orders-worker --service orders-worker --tests-filter '(location CONTAINS ":pull")'
```

The ack metrics in [check that the subscriber kept up](#check-that-the-subscriber-kept-up) read a REST subscriber's own `:pull` and `:acknowledge` calls as they read the gRPC ones.

## Push subscriptions

A push subscription has Pub/Sub send each message to your service as an HTTP `POST` to the push endpoint, and your service acks it by answering with a 2xx status. The body is a JSON envelope:

```json
{
  "message": {
    "data": "eyJvcmRlciI6MX0=",
    "attributes": { "type": "created" },
    "messageId": "2070443601311540",
    "publishTime": "2026-11-16T09:00:00.000Z"
  },
  "subscription": "projects/shop/subscriptions/orders-push"
}
```

Capture records each push as an inbound HTTP request, so a replay sends the recorded pushes to your service like any other inbound traffic, at their recorded pace, and compares its responses with the recording. Republish and a Pub/Sub project are not needed. To multiply the load, raise the number of vUsers, as for any HTTP service.

### Replace the push token

When the subscription has authentication turned on, Pub/Sub sends each push with a Google-signed OIDC token in the `Authorization: Bearer` header. The token expires an hour after Google issued it, so a service that verifies it rejects the recorded token on replay, usually with 401 or 403.

If your service does not verify the token itself, because Cloud Run or Identity-Aware Proxy checks it in front of your service and the replay sends straight to your service, there is nothing to do.

Otherwise give each replayed push a fresh token that your service accepts. It must be signed by Google, carry the audience your service checks, which is often the push endpoint URL and not the replay's target, and carry the email of the service account your service expects. The [`token_fetch`](../transformation/transforms/token_fetch.md) transform requests one during the replay.

In your cluster, when the generator [runs as the push service account](../replay/generator-service-account.md), ask the GKE metadata server for an ID token. `format=full` adds the `email` claim that most verifiers check. An ID token lasts an hour, so `ttl` reuses each one for 50 minutes:

```json
{
  "filters": {
    "filters": [{ "include": true, "detectedLocation": "/push/orders", "operator": "CONTAINS" }]
  },
  "extractor": { "type": "http_req_header", "config": { "name": "Authorization" } },
  "transforms": [
    {
      "type": "token_fetch",
      "config": {
        "grant": "request",
        "method": "GET",
        "url": "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=https://orders.example.com/push/orders&format=full",
        "headers": "{\"Metadata-Flavor\":\"Google\"}",
        "tokenPath": "@body",
        "ttl": "50m"
      }
    }
  ]
}
```

When the generator runs as another service account, have it mint a token for the push service account with the IAM Credentials API instead. The generator's service account needs the Service Account OpenID Connect Identity Token Creator role (`roles/iam.serviceAccountOpenIdTokenCreator`) on the push service account. The nested `google` fetch gets the generator's own access token from the metadata server, and the outer request exchanges it for an ID token:

```json
{
  "type": "token_fetch",
  "config": {
    "grant": "request",
    "method": "POST",
    "url": "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/pubsub-push@shop.iam.gserviceaccount.com:generateIdToken",
    "headers": "{\"Authorization\":\"Bearer ${{fetch:google}}\"}",
    "body": "{\"audience\":\"https://orders.example.com/push/orders\",\"includeEmail\":true}",
    "tokenPath": "token",
    "ttl": "50m",
    "fetches": "{\"google\":{\"grant\":\"request\",\"method\":\"GET\",\"url\":\"http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token\",\"headers\":{\"Metadata-Flavor\":\"Google\"}}}"
  }
}
```

With proxymock on your machine there is no metadata server. Mint a token with `gcloud` before the replay:

```bash
export PUSH_TOKEN=$(gcloud auth print-identity-token --impersonate-service-account=pubsub-push@shop.iam.gserviceaccount.com --audiences=https://orders.example.com/push/orders --include-email)
```

Then send it with the [`constant`](../transformation/transforms/constant.md) transform. The token lasts an hour, so this suits a replay that finishes within that time:

```json
{
  "extractor": { "type": "http_req_header", "config": { "name": "Authorization" } },
  "transforms": [
    { "type": "constant", "config": { "new": "Bearer ${{env_var:PUSH_TOKEN}}" } }
  ]
}
```
