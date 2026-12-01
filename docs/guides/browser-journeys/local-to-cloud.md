---
title: Test a frontend from local recording to Cloud replay
description: Record a Playwright journey with proxymock, replay with API mocks, and find a changed API response in a Speedscale Cloud report.
---

# Test a frontend from local recording to Cloud replay

A shopper clicks **Check stock** and expects **In stock**. Record that interaction and its API response with proxymock. Then use the same journey to verify that the UI works with recorded data and that a deployed API still returns the expected result.

## Start the demo

Use Node.js 22 or newer and [an installed and initialized proxymock CLI](../../proxymock/getting-started/installation.md). Run these commands in a new working directory.

```bash
mkdir browser-stock-demo
cd browser-stock-demo
npm init -y
npm install ws
npm install -D @playwright/test
npx playwright install chromium
curl -fsSLO https://docs.speedscale.com/examples/browser-websocket/demo.mjs
node demo.mjs
```

The demo serves a page at `http://localhost:8080/` and a same-origin API at `/api/stock`.

> **Coding agent prompt**
>
> Set up the stock demo and Playwright dependencies in a fresh directory. Start the demo and verify that `GET /api/stock` returns `{"status":"In stock"}`. Keep the server running for browser recording.

## Record the interaction

Open a second terminal in the demo directory and run:

```bash
proxymock record --browser http://localhost:8080 --out ./recording
```

In Chromium, click **Check stock** and wait for **In stock**. Before closing the window, confirm the API call went through the recording proxy. For a loopback address, you can explicitly send the same request through the proxy from a third terminal:

```bash
curl --noproxy '' --proxy http://localhost:4140 http://localhost:8080/api/stock
```

Close Chromium to save the recording and the generated spec. Open `proxymock web --in ./recording` and check for an outbound `GET /api/stock` with the expected body. Give the generated journey a named step and assert the status text, or replace the generated spec with the provided [stock journey](/examples/browser-websocket/stock.spec.ts):

```bash
mkdir journeys
curl -fsSL https://docs.speedscale.com/examples/browser-websocket/stock.spec.ts \
  -o journeys/stock.spec.ts
```

The spec navigates to `/`, so the replay can supply the frontend's URL.

> **Coding agent prompt**
>
> Start the browser recording and ask me to click **Check stock** in Chromium. Check that the recording contains the outbound stock response. Prepare the provided Playwright spec and explain how its named step maps to that API call.

## Replay locally with mocks, then observe the real API

Restart the demo with `REGRESSION=1 node demo.mjs`. It now serves **Sold out**. In separate terminals, run:

```bash
proxymock mock --in ./recording --no-passthrough
```

```bash
proxymock replay --in ./recording --browser ./journeys \
  --test-against http://localhost:8080 --browser-proxy http://localhost:4140 \
  --out ./mocked-run
```

The journey should pass. The page comes from the changed demo, while `GET /api/stock` is answered from the recording. Stop the mock server and restart it in observe mode:

```bash
proxymock mock --in ./recording --observe-real-apis
```

Run the same replay with `--out ./live-run`. This time the browser receives **Sold out** and the `check stock` assertion fails. Compare the journey verdicts in the terminal or in [the local results](./run-locally.md#read-the-results).

> **Coding agent prompt**
>
> Replay the stock journey against the changed demo with recorded responses and then with live API observation. Keep the two output directories. Report which run passed, which failed, and the actual and recorded values for the stock call.

## Repeat the comparison in Speedscale Cloud

Use a [registered Kubernetes cluster](./run-in-cluster.md#before-you-start) and a frontend URL reachable from both your workstation and the cluster. For the sample demo, use the [Kubernetes deployment instructions](../websocket/cloud.md#deploy-the-demo) and expose it through your test environment's ingress. Begin with the unchanged demo.

1. Run [the recording step](#record-the-interaction) against that shared URL and write it to `./cloud-recording`. Click **Check stock** and verify that the recorded outbound API URL uses the same host and port that the browser will use in the Cloud replay. Keep the same `./journeys` directory.
2. Push the recording and journey together:

   ```bash
   proxymock cloud push snapshot --in ./cloud-recording --browser ./journeys \
     --name browser-stock-demo
   ```

3. Deploy the changed demo with `REGRESSION=1` at the same URL. Open the snapshot in the dashboard and start a [Browser journeys replay](./run-in-cluster.md#from-the-dashboard). Set the **Frontend URL**, choose the cluster, and leave **Answer the frontend's API calls from the recording** on. Check that the journey passes.
4. Run again with **Answer the frontend's API calls from the recording** turned off. In the report, open **Journeys**, expand `shopper checks stock`, and open the `check stock` step. Look for the failed text assertion and the changed `GET /api/stock` response. Open the trace to compare the rendered text with the recorded API response.

> **Coding agent prompt**
>
> Prepare the snapshot push command and the dashboard settings for the recorded and live runs. After the runs finish, compare the two reports and locate the Playwright step and API response that explain the failure.

### Start the same run from the CLI

On a proxymock version that supports `cloud replay --browser`, set `DEMO_FRONTEND` to the shared frontend URL and `DEMO_CLUSTER` to the cluster name registered in Speedscale Cloud:

```bash
proxymock cloud replay --in ./cloud-recording --browser ./journeys \
  --cluster "$DEMO_CLUSTER" --target "$DEMO_FRONTEND" --wait
```

Add `--no-mocks` to repeat the live API comparison. For a direct Kubernetes run with your kubeconfig, see [Run journeys in a cluster](./run-in-cluster.md#from-the-command-line).

## Run the journey in CI

Start by running the local mock and replay commands in a CI job. Install Playwright and Chromium, start the demo, and keep the replay output even if the job fails. Set `REGRESSION=1` and use the recorded response for an isolated UI check. Use the observe mode example to make the changed API response visible. See [CI/CD](../../proxymock/guides/cicd.md) for authentication, JUnit, and artifacts.

Once the published GitHub Action or GitLab component version you plan to use lists a `browser` input, you can preview the workflow from the demo repository root:

```bash
proxymock ci init github --in ./recording --browser ./journeys \
  --app-command "node demo.mjs" --app-port 8080 --dry-run
```

Use `gitlab` in place of `github` for GitLab CI. Check the generated version pin, dependency installation, and the recording and spec paths before writing the workflow. Store the synthetic recording and journey with the demo or make them available to the CI job.
