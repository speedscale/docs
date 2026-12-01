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

A WebSocket session starts with an HTTP `Upgrade: websocket` request and a `101 Switching Protocols` response. Speedscale stores the handshake and each subsequent recorded message in separate request/response pairs (RRPairs). This includes text, binary, and control frames in both directions. The message records identify their connection so you can inspect or filter them with the handshake.

### Capture methods

| Environment | Capture method |
| --- | --- |
| proxymock | Record through the inbound proxy for a service you want to replay against. Use an outbound proxy or mapped port to capture a dependency you want to mock. |
| Kubernetes | [eBPF capture](./capture/kubernetes.md) observes supported socket and TLS traffic. [Sidecar capture](./capture/sidecar-namespaced.md) records the handshake and messages as they pass through the proxy. |

Capture from before the upgrade through the close, and keep those records together when saving or filtering the snapshot. Prefer a short, representative exchange for long-lived connections.

### Viewing WebSocket traffic

In the [Traffic Viewer](./capture/filter.md), the upgrade appears as an HTTP request. The subsequent client and server rows with no HTTP status show a neutral **Frame** badge. Open a row to see direction, opcode, and payload. The upgrade status and message contents provide different evidence. Check both when investigating a failure.

## Replaying WebSocket sessions

Each virtual user opens its own connections. The generator opens a new handshake using the recorded path, query, headers, and offered subprotocols. It generates a fresh WebSocket key and uses replay session cookies when the test config honors `Set-Cookie`. Then it sends recorded client messages and reads the next live server message for each recorded server message. The live response is used in the replay comparison.

A wrong message type, an unexpected close, or a read timeout fails the affected message. The generator handles close exchanges and skips recorded ping and pong entries. The WebSocket client handles protocol-level ping responses.

### Replay with proxymock

Use an inbound recording and retarget it to your service with `proxymock replay --test-against http://...`. Use an `https://` target for `wss://`. See the [local walkthrough](./websocket/proxymock.md#replay-against-the-service).

### Load testing

Increase the number of virtual users to exercise concurrent connections. Watch the upgrade, message failures, and timeouts as concurrency increases. See the [local load example](./websocket/proxymock.md#replay-against-the-service) or [Speedscale Cloud load workflow](./websocket/cloud.md#run-under-load).

### Timing and ordering

The generator pairs the next live server message with the next recorded server message in that connection. An extra or reordered message can shift subsequent comparisons. When the precise timing of a push matters, measure it in the application or client alongside the replay.

### Assertions

Inspect the upgrade outcome and the server payload comparisons in the replay results. Stable response fields can reveal a change. Fields that differ between recorded messages on the same path may be treated as volatile. Use the expected message type, body comparison, and timeout result to diagnose where the exchange first diverged.

## Mocking WebSocket endpoints

The responder matches the upgrade to a recording and generates a fresh `Sec-WebSocket-Accept` for the current client. It walks the captured session in order. For recorded client text or binary messages, it waits for a message of the expected type and compares its payload byte for byte. When a recorded server message comes next, it sends that message, including messages initiated by the server. The responder advances according to the sequence and the client's progress.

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
- **Binary payloads and extensions.** Inspect the binary payload when a text diff is unhelpful. If a peer requires compression or other extensions, check what the fresh handshake negotiated.
- **Application protocols.** Replay uses the recorded message sequence. For protocols that multiplex logical channels or send messages in variable order, add application-level checks for the semantics that matter.

For UI behavior, use [Browser Journeys](./browser-journeys/index.md). For the WebSocket handshake and message stream, use the protocol replay described here.
