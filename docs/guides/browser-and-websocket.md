---
title: Browser and WebSocket
description: Choose a workflow for Playwright browser journeys, browser traffic capture, or WebSocket recording, replay, and mocking.
---

# Browser and WebSocket

Choose the workflow by what you want to verify. You can start on your machine with proxymock and use the same recordings in a Speedscale Cloud replay on a registered Kubernetes cluster.

| I want to | On my machine with proxymock | In Kubernetes or Speedscale Cloud |
| --- | --- | --- |
| Verify what a user can do in the UI, with recorded or live API responses | Record or write a Playwright journey, then run `proxymock replay --browser`. | Start a browser replay with the Kubernetes CLI path, the Cloud CLI path, or the dashboard. Inspect steps, API calls, web vitals, and failure artifacts. |
| Capture the network calls a browser makes so I can inspect or mock them | Route a browser through `proxymock record`, then serve the recording with `proxymock mock`. | Record a browser journey locally and [push the recording and journey to Cloud](./browser-journeys/run-in-cluster.md#from-the-dashboard) when you want to reuse them from a snapshot. |
| Check a WebSocket service for message regressions or behavior under load | Record an inbound session, then use `proxymock replay` against the service. To stand in for a downstream socket, record the outbound session and run `proxymock mock`. | Capture a session into a snapshot, then run a regression or load replay from the dashboard. Use the responder when a workload needs a recorded WebSocket dependency. |

## Choose a guide

- [Test a frontend from local recording to Cloud replay](./browser-journeys/local-to-cloud.md). Run the same journey with recorded and live API responses, then find the cause of a failure.
- [Capture browser traffic with proxymock](./browser.md). Set up a Firefox proxy and inspect or mock the recorded calls.
- [Test WebSockets with proxymock](./websocket/proxymock.md). Replay a captured session against a service and serve the same exchange as a dependency mock.
- [Test WebSockets in Speedscale Cloud](./websocket/cloud.md). Capture a snapshot, run replays, and inspect the handshake and messages.

Playwright journeys check what the browser renders and how it behaves. WebSocket traffic replays check the upgrade and message exchange against a service. Start with the corresponding workflow, then add the other when you need both kinds of evidence.
