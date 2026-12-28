---
title: Run journeys in a cluster
description: "Run Playwright journeys as a Kubernetes replay against a deployed frontend: start it with proxymock cluster replay start --browser, with or without Speedscale cloud, from the dashboard's replay launcher on a snapshot that carries journeys, or on a schedule that alerts when one fails."
sidebar_position: 3
---

# Run journeys in a cluster

In a cluster, the Speedscale operator runs your journeys in a generator pod against a frontend deployed in Kubernetes, or any frontend the cluster can reach. A responder runs beside the browser in the same pod and answers the frontend's API calls from the recording, so the frontend's API tier does not have to be deployed.

## Before you start

Use an address the browser pod can resolve and reach. `localhost` in a browser pod refers to that pod. A Kubernetes Service address such as `shop-frontend.web` identifies the `shop-frontend` Service in the `web` namespace. Use your frontend's ingress URL if that's the route you want the test to exercise. [DNS for Kubernetes Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)

- The [Speedscale operator](../../getting-started/installation/install/README.md) installed in the cluster, on a release that includes browser journeys.
- The frontend's URL as the cluster sees it, such as `http://shop-frontend.web:80`.
- Journeys that follow [what a replay expects](./write-journeys.md#what-a-replay-expects).

The generator pod for a journey replay uses the `generator-browser` image: the generator on the official Playwright image, with Node.js, `@playwright/test`, `@axe-core/playwright`, and the Chromium, Firefox and WebKit browsers. Branded Chrome and Edge are left out. The image is larger than the usual generator image, and the pod gets a 1 GiB memory-backed `/dev/shm`, which the browsers need.

## From the command line

`proxymock cluster replay start --browser` packs a folder of journeys with the recording and runs them in the cluster:

```bash
proxymock cluster replay start --in <recording> --browser ./journeys \
  --target http://shop-frontend.web:80 --wait
```

`--target` is the frontend's URL. What happens by default:

- **The snapshot stays in the cluster.** The recording and journeys are staged in the cluster's forwarder, with no Speedscale cloud round trip. Add `--snapshot-source cloud` to push them to Speedscale cloud with the snapshot and read the run as a report there.
- **The frontend's API calls are mocked.** The responder beside the browser answers calls to the hosts the recording knows from the recording, and reaches every other host directly. Add `--no-mocks` to send every call to the real APIs instead; see [Mocks and real APIs](./mocks-and-real-apis.md).
- **Only the generator runs.** The replay defaults to `generator-only` mode, because the responder it needs runs inside the generator pod.
- **The test config is the built-in one with journeys turned on.** Pass `--test-config` to use your own; its other [browser settings](../../reference/configuration/browser.md) and goals apply.
- **The journeys' Playwright config comes along.** A `playwright.config.*` at the root of the journeys folder is packed with them and honored in the cluster. The [run settings](./playwright-config.md#run-settings) flags, such as `--browser-engines firefox,webkit`, `--browser-retries 2` or `--browser-shard 1/4`, override it for the run. `proxymock cloud replay --browser-shards 4` splits one replay across four generator pods with one report.

With `--wait`, the command follows the replay to the end. A cloud-free run then prints its result, exits nonzero if it missed its goals, and downloads the files Playwright kept, such as each failed journey's screenshot, trace and error context:

```text
screenshots, traces and videos Playwright kept, saved to browser-artifacts/<report id>:
  shopper sees a checkout button (checkout.spec.ts:3) screenshot: browser-artifacts/<report id>/shopper-sees-a-checkout-button/test-failed-1.png
  shopper sees a checkout button (checkout.spec.ts:3) trace: browser-artifacts/<report id>/shopper-sees-a-checkout-button/trace.zip
open a trace with: npx playwright show-trace browser-artifacts/<report id>/shopper-sees-a-checkout-button/trace.zip
```

A run with `--snapshot-source cloud` keeps the same files with its report instead.

[Run a replay in your cluster](../../proxymock/guides/cluster.md) covers the rest of `proxymock cluster replay`: choosing a cluster and namespace, `status`, and `stop`.

## Through Speedscale cloud

The Cloud API starts the replay and stores the report. The Playwright browser runs in the registered cluster. Choose the Cloud path when teammates or a CI job need to open the same report and the frontend is reachable from that cluster. [Choose where a replay runs](../../proxymock/guides/replay-paths.md)

`proxymock cloud replay --browser` runs journeys in a cluster registered with Speedscale cloud. It needs a Speedscale cloud login, not a kubeconfig:

```bash
proxymock cloud replay --in <recording> --browser ./journeys \
  --cluster prod-us-east -n web --target http://shop-frontend.web:80 --wait
```

`--target` is the frontend's URL as the cluster reaches it. The recording is pushed as a snapshot with the journeys stored beside it, and the run lands in Speedscale cloud as a report with a dashboard link. With `--snapshot-id`, the journeys are attached to a snapshot that is already in Speedscale cloud instead.

The frontend's API calls are answered from the recording by a responder beside the browser. `--no-mocks` sends them to the real APIs, and the report compares the answers with the recording. `--workload`, `--route`, `--mock` and the mock attachments do not apply to a journey run. The [run settings](./playwright-config.md#run-settings) flags work here too, and `--dry-run` shows the frontend and mocking without starting anything.

## From the dashboard

The dashboard starts a journey replay from a snapshot that carries journeys. Store journeys with a snapshot when you push it:

```bash
proxymock cloud push snapshot --in <recording> --browser ./journeys
```

A `proxymock cluster replay start --browser --snapshot-source cloud` run stores them the same way.

Then open the replay launcher for that snapshot at `/replay-launcher?snapshotId=<snapshot id>`:

1. Under **Start from**, pick **Browser journeys**. The row appears only when the snapshot carries journeys, and names its specs.
2. Under **System under test**, enter the **Frontend URL**, the frontend's URL as the cluster sees it.
3. Pick the cluster under **Where it runs**.
4. Leave **Answer the frontend's API calls from the recording** on to mock the frontend's APIs, or turn it off to send every call to the real APIs and compare the answers with the recording.
5. Check the goals under **Test settings**. The template starts with **Browser journeys passing ≥ 100%**. Use **All settings… → Goals** to add execution count, mock coverage or performance goals, then **Apply to this run**. [Set browser test goals](./set-goals.md#set-goals-in-the-dashboard) walks through the controls and saving a reusable config.
   **Test settings** also holds the run settings: browsers, devices, projects, retries, video, flaky handling and the accessibility scan. **Generator pods** splits the journeys across that many pods; see [Split one replay across generator pods](./playwright-config.md#split-one-replay-across-generator-pods).
6. Select **Start**. When the replay finishes, open its report's **Journeys** tab; see [Read the results](./read-results.md).

![The replay launcher with the Browser journeys template: the summary reads "Run 2 browser journeys against http://shop-spa.browser-demo:80 in mattintosh / default, answering their API calls from the recording, and pass if Browser journeys passing ≥ 100%", System under test holds the Frontend URL and names the snapshot's specs, and Mocks has the switch Answer the frontend's API calls from the recording turned on](./images/launcher-browser-journeys.png)

The run panel beside the launcher shows the `proxymock cluster replay start --browser` command for the same run, for a replay from your machine's copy of the journeys and recording.

![Expanded Test settings showing browser run controls and pass goals](./images/launcher-test-settings.png)

Changes under **Test settings** apply to this run. **Save as test config** keeps them for future runs.

## On a schedule

A [schedule](/concepts/schedules) runs the journeys at the times you choose and tells you when one fails. It needs a snapshot that [carries the journeys](#from-the-dashboard) and a saved test config that turns them on.

1. Save a test config with **Save as test config** in the replay launcher, or push one like the [example below](#in-a-test-config). Include the **Browser journeys passing** goal.
2. In **Schedules**, select **Create schedule** and choose an interval or enter a cron expression.
3. Add a **Replay** action. Choose the snapshot, the cluster, the frontend's own namespace and workload, and the saved test config. The journeys open the frontend through that workload's Service.
4. Add a **Notify** action after it, set to **On failure**, with the webhook to call. For Slack, select **Use Slack default**.
5. Save the schedule, then open it and select **Run now** to check it.

The alert names each journey that failed, with its spec file and line, and links to the report:

```text
nightly-journeys finished with status failure
Error: the replay missed its goals: browserJourneyPassPct >= 100; 1 browser journey failed: shopper sees a checkout button (checkout.spec.ts:3)
```

A failed journey sends the alert even when the test config has no goal that counts journeys. A flaky journey that passed on a retry does not, unless **Fail the run when a journey is flaky** is on. A quarantined journey never does. [Notify](/concepts/schedules#notify) covers the webhook payload and message templates.

## From a coding agent

The proxymock MCP server's replay tools run journeys when the call names a `browser` directory:

| Tool | Runs the journeys |
| --- | --- |
| `replay_traffic` | On your machine, against `test-against`. Pass `browser-proxy` with the address of a running `mock_server_start` mock to answer the frontend's API calls from the recording. |
| `cluster`, action `replay-start` | In a cluster from your kubeconfig, against `target`, the same way as `proxymock cluster replay start --browser`. |
| `cloud_replay`, action `start` | In a cluster through Speedscale cloud, against `target`, the same way as `proxymock cloud replay --browser`. |

Each takes the run settings as parameters: `browser-engines`, `browser-retries` and the rest on `replay_traffic`, and `browser_engines`, `browser_retries` and the rest on `cluster` and `cloud_replay`. See the [MCP tool reference](../../proxymock/how-it-works/mcp-tools.md). The `browser-journey-tests` skill, which ships with the MCP server and in the [Speedscale skills](https://github.com/speedscale/skills) repository, teaches an agent to write journeys and run them this way.

## In a test config

Any replay runs journeys when its test config turns them on. The command line and the launcher set this for you. To run journeys from a CI pipeline or your own config, set `generator.browser`:

```json
{
  "generator": {
    "browser": {
      "enabled": true,
      "responderProxy": true,
      "workers": 2,
      "journeyTimeout": "60s",
      "blockPatterns": ["**/www.googletagmanager.com/**"]
    }
  },
  "cluster": {
    "replayMode": "generator-only"
  },
  "rules": [
    { "metricName": "browserJourneyPassPct", "type": "TOO_LOW", "value": 100, "action": "ALERT" },
    { "metricName": "browserLcpP95", "type": "TOO_HIGH", "value": 2500, "action": "ALERT" }
  ]
}
```

The journeys come from the snapshot. To carry them in the config itself, put them in `journeyFiles`. Run settings such as `browsers`, `retries` and `video` go in the same section; see [Run settings](./playwright-config.md#run-settings). Every setting is in the [browser test config reference](../../reference/configuration/browser.md).
