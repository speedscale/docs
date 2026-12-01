---
sidebar_position: 10
title: WebSocket Testing
description: Capture, replay, and mock recorded WebSocket connections with proxymock and Speedscale Cloud.
---

# WebSocket Testing

Speedscale captures and replays WebSocket connections alongside HTTP traffic. Replay an inbound recording to check a WebSocket service. Mock an outbound recording to test a workload that connects to a WebSocket dependency.

- [Test WebSockets with proxymock](./websocket/proxymock.md) to record, replay, and mock the same exchange on your machine.
- [Test WebSockets in Speedscale Cloud](./websocket/cloud.md) to capture a snapshot, replay it in a registered cluster, and inspect a regression or load report.

## How Speedscale captures WebSocket traffic

A WebSocket session starts with an HTTP `Upgrade: websocket` request and a `101 Switching Protocols` response. Speedscale stores the handshake and each subsequent recorded message in separate request/response pairs (RRPairs). This includes text, binary, and control frames in both directions. A message split across fragments is stored as one record. The message records identify their connection so you can inspect or filter them with the handshake.

### Capture methods

| Environment | Capture method |
| --- | --- |
| proxymock | Record through the inbound proxy for a service you want to replay against. Use an outbound proxy or mapped port to capture a dependency you want to mock. |
| Kubernetes | [eBPF capture](./capture/kubernetes.md) observes supported socket and TLS traffic. [Sidecar capture](./capture/sidecar-namespaced.md) records the handshake and messages as they pass through the proxy. |

Capture from before the upgrade through the close, and keep those records together when saving or filtering the snapshot. Prefer a short, representative exchange for long-lived connections.

### Viewing WebSocket traffic

In the [Traffic Viewer](./capture/filter.md), the upgrade appears as an HTTP request. The subsequent client and server rows with no HTTP status show a neutral **Frame** badge. In proxymock web and replay results, message records keep the upgrade's path and have `CLIENT` or `SERVER` as their method. Open a row to see direction, opcode, and payload. The upgrade status and message contents provide different evidence. Check both when investigating a failure.

## Replaying WebSocket sessions

Each virtual user opens its own connection for each recorded session and closes it at the end of each pass. The generator opens a new handshake using the recorded path, query, `Host`, headers, and offered subprotocols. It generates a fresh WebSocket key and uses replay session cookies when the test config honors `Set-Cookie`. Then it sends recorded client messages, keeping the recorded gap between messages, and reads the next live server message for each recorded server message. The live response is used in the replay comparison. Generator transforms apply to message records like any other request, so you can rewrite a client payload or extract a value from a live server message.

A wrong message type fails that message. An unexpected close, a read timeout, or a failed write fails the message and ends the connection, so the rest of that session's messages fail with no open WebSocket session. The read timeout is the test config's `generator.requestTimeoutSeconds`, 10 seconds by default, which also limits the handshake and each write. The generator handles close exchanges and skips recorded ping and pong entries. The WebSocket client answers protocol-level pings while it waits for a server message.

### Replay with proxymock

Use an inbound recording and retarget it to your service with `proxymock replay --test-against http://...`. Use an `https://` target for `wss://`; the generator accepts self-signed certificates. See the [local walkthrough](./websocket/proxymock.md#replay-against-the-service).

### Load testing

Increase the number of virtual users to exercise concurrent connections. Each virtual user replays whole sessions, handshake first. Each message counts as a request in the latency and throughput figures, and there is no separate connection count. Watch the upgrade, message failures, and timeouts as concurrency increases. See the [local load example](./websocket/proxymock.md#replay-against-the-service) or [Speedscale Cloud load workflow](./websocket/cloud.md#run-under-load).

### Timing and ordering

The generator pairs the next live server message with the next recorded server message in that connection. An extra or reordered message can shift subsequent comparisons. The mock does not reproduce recorded timing: it sends recorded server messages back to back as soon as the client message before them arrives. When the precise timing of a push matters, measure it in the application or client alongside the replay.

### Assertions

Inspect the upgrade outcome and the server payload comparisons in the replay results. Each server message is compared with the same message in the recording, so plain-text and JSON messages are both checked, even though every message in a connection shares the upgrade's path. Values that look generated, such as UUIDs and timestamps, are left out of the comparison. A field that takes different values in the same message across repeated sessions or replay passes, such as a greeting that names each connection, is treated as volatile and left out too. Use the expected message type, body comparison, and timeout result to diagnose where the exchange first diverged.

With proxymock, the built-in regression config checks status codes, headers, and schemas. Add `--fail-if 'requests.response-match-pct < 100'` to fail the run when a message body changes, and read the changed field from `bodyChanges` in `replay-verdict.json`. See the [local walkthrough](./websocket/proxymock.md#replay-against-the-service).

## Mocking WebSocket endpoints

The responder matches the upgrade to a recording and generates a fresh `Sec-WebSocket-Accept` for the current client. It walks the captured session in order. For recorded client text or binary messages, it waits for a message of the expected type and compares its payload byte for byte. When a recorded server message comes next, it sends that message, including messages initiated by the server. The responder advances according to the sequence and the client's progress.

A client message with the wrong type or a different payload, or no client message within 30 seconds, ends the mocked session without a close frame. The responder serves the recorded payloads as captured, so responder transforms do not apply to messages. A client message that carries a timestamp or a generated ID will not match. The recorded subprotocol is echoed only when the client offers it.

### Mocking with proxymock

Point the client at a mapped mock port or forward proxy. See [Mock the downstream endpoint](./websocket/proxymock.md#mock-the-downstream-endpoint) for a complete exchange with passthrough disabled.

## Supported frame types

| Type | Generator replay | Responder mock |
| --- | --- | --- |
| Text and binary | Sends client messages and reads live server messages for comparison. | Checks client payloads and sends recorded server payloads. |
| Ping and pong | Skips recorded entries. The client handles ping responses. | Skips recorded client entries and can send recorded server controls. |
| Close | Sends or reads the recorded closing exchange. | Handles the close as the recorded exchange ends. |

## Known limitations

- **Missing handshake.** Start capture before connecting. Preserve the handshake and messages together when filtering a recording.
- **Unexpected status instead of `101`.** Check the target scheme, path, authentication, and offered subprotocol before inspecting message mismatches.
- **Timeouts or shifted comparisons.** Find the first unexpected or missing message in the same connection. A server push introduced by a new version can shift the comparisons that follow.
- **Compression and other extensions.** Replay and mock negotiate no extensions, so live messages are uncompressed. A session captured with `permessage-deflate` stores compressed payloads that will not match. Capture with compression turned off.
- **Binary payloads.** Inspect the binary payload when a text diff is unhelpful.
- **Volatile client payloads.** The mock compares client messages byte for byte. Keep timestamps and generated IDs out of the client messages of a session you mock, or test that client with a replay instead.
- **Application protocols.** Replay uses the recorded message sequence. For protocols that multiplex logical channels or send messages in variable order, add application-level checks for the semantics that matter.

For UI behavior, use [Browser Journeys](./browser-journeys/index.md). For the WebSocket handshake and message stream, use the protocol replay described here.
