---
title: Test WebSockets with proxymock
description: Record an inbound WebSocket session, replay it against a service, and mock the same exchange as an outbound dependency.
---

# Test WebSockets with proxymock

Use one short session to test both sides of a WebSocket connection. The demo server sends `welcome`, the client sends `check`, the server echoes `check`, and the client closes with code `1000`.

## Start the demo

Use Node.js 22 or newer and [an installed and initialized proxymock CLI](../../proxymock/getting-started/installation.md). In a new directory, run:

```bash
npm init -y
npm install ws
curl -fsSLO https://docs.speedscale.com/examples/browser-websocket/demo.mjs
curl -fsSLO https://docs.speedscale.com/examples/browser-websocket/socket-client.mjs
node demo.mjs
```

Leave the server running on port `8080`. Run the following commands in separate terminals in this directory.

## Record the service's inbound session

Start a recorder in front of the application:

```bash
proxymock record --app-port 8080 --out ./socket-inbound --out-format json
```

Run the sample client through the inbound proxy:

```bash
node socket-client.mjs ws://localhost:4143/ws
```

Wait for the client to report `welcome`, `check`, and close code `1000`, then stop the recorder. Open `proxymock web --in ./socket-inbound` and find the upgrade and its client and server messages. Keep the whole connection together when preparing the replay.

## Replay against the service

Replay the inbound recording against the server on its application port:

```bash
proxymock replay --in ./socket-inbound --test-against http://localhost:8080 \
  --test-config regression --out ./socket-baseline
```

Restart the server with `REGRESSION=1 node demo.mjs` and repeat the replay with `--out ./socket-regression`. The upgrade still succeeds and the server still sends `welcome`. The next expected server message changes from `check` to `changed`. Compare the recorded and live message bodies in the replay results.

For a short load run, restart the unchanged server and run:

```bash
proxymock replay --in ./socket-inbound --test-against http://localhost:8080 \
  --vus 5 --for 30s
```

Each virtual user opens its own connections to replay the session. Use `https://` as the replay target when the service uses `wss://`.

> **Coding agent prompt**
>
> Record the demo's inbound WebSocket session and verify that the handshake, welcome, client message, reply, and close are present. Run a baseline and then replay against the changed server. Show the first server message that differs.

## Mock the downstream endpoint

Restart the unchanged server. Record the demo as an outbound dependency through a mapped port:

```bash
proxymock record --map 8081=http://localhost:8080 --out ./socket-outbound --out-format json
```

Run the client against the mapped port and wait for it to close:

```bash
node socket-client.mjs ws://localhost:8081/ws
```

Stop the recorder and the demo server. Start the mock with the same mapping so the client can reuse its address:

```bash
proxymock mock --in ./socket-outbound --map 8081=http://localhost:8080 --no-passthrough
```

Run the same client command on port `8081`. It should receive the recorded welcome and reply, then close normally. The live server is stopped, so the successful exchange verifies that the mock served it. If the handshake fails, confirm that the recording is outbound and contains the upgrade and messages for `/ws`.

> **Coding agent prompt**
>
> Record the demo's outbound WebSocket session using the mapped port. Stop the server, start proxymock in mock mode, and run the same client through the mock. Verify the messages and close code.

See [WebSocket Testing](../websocket.md) for message matching, limitations, and troubleshooting.
