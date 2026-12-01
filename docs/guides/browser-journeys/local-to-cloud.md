---
title: Test a frontend from local recording to Cloud replay
description: Record a Playwright journey with proxymock, replay with API mocks, and find a changed API response in a Speedscale Cloud report.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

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

In Chromium, click **Check stock** and wait for **In stock**. The browser sends every request through the recording proxy, including requests to `localhost`, so the page's call to its own `/api/stock` is recorded too.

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

Run the same replay with `--out ./live-run`. This time the browser receives **Sold out** and the `check stock` assertion fails. The terminal names the call that explains the failure:

```text
  ✗ shopper checks stock (stock.spec.ts:3)
      Error: expect(locator).toHaveText(expected) failed
      answered differently from the recording: GET http://localhost:8080/api/stock (Body JSON)
Browser journeys: 0 passed, 1 failed, 0 skipped
```

The run also keeps the failed journey's screenshot and trace, and writes a failure bundle under `./live-run/replay-failures`. See [the local results](./run-locally.md#read-the-results) for every file a run writes.

> **Coding agent prompt**
>
> Replay the stock journey against the changed demo with recorded responses and then with live API observation. Keep the two output directories. Report which run passed, which failed, and the actual and recorded values for the stock call.

## Heal the journey when the button moves

A redesign that renames a button breaks the journey's locator even though the flow still works. Stop the mock server and the demo, then restart the demo with the button renamed to **Check availability**:

```bash
RENAME=1 node demo.mjs
```

Ask proxymock to repair the journey, comparing against the mocked run where it passed:

```bash
proxymock journeys heal --in ./recording --browser ./journeys \
  --url http://localhost:8080 --baseline ./mocked-run
```

Heal accepts a new locator only when the journey passes with it and makes the same API calls as in the passing run:

```text
shopper checks stock (stock.spec.ts): healed
  failed step: Click getByRole('button', { name: 'Check stock' }) at stock.spec.ts:7
  the journey passes and makes the same API calls as in the run where it last passed
  tried page.getByRole('button', { name: 'Check availability', exact: true }): accepted
  - await page.getByRole('button', { name: 'Check stock' }).click();
  + await page.getByRole('button', { name: 'Check availability', exact: true }).click();
  checked against mocked-run, where the journey made GET /api/stock
Patch: journey-heal.diff
```

Heal changes nothing until you apply the patch. In your own project, apply `journey-heal.diff` with `git apply` or run heal again with `--write`. With `--pr`, heal opens a pull request with the fix instead. Leave the patch unapplied here: the rest of this guide uses the original **Check stock** button. Stop the demo and restart it with `node demo.mjs` before you continue. See [Explore and heal journeys](./explore-and-heal.md#heal-a-journey-whose-element-moved).

> **Coding agent prompt**
>
> Restart the demo with `RENAME=1` and run `proxymock journeys heal` with the mocked run as the baseline. Show me the proposed locator change and the API calls heal compared. Do not apply the patch.

## Repeat the comparison in Speedscale Cloud

Use a [registered Kubernetes cluster](./run-in-cluster.md#before-you-start) and a frontend URL reachable from both your workstation and the cluster. For the sample demo, use the [Kubernetes deployment instructions](../websocket/cloud.md#deploy-the-demo) and expose it through your test environment's ingress. Begin with the unchanged demo.

1. Run [the recording step](#record-the-interaction) against that shared URL and write it to `./cloud-recording`. Click **Check stock** and verify that the recorded outbound API URL uses the same host and port that the browser will use in the Cloud replay. Keep the same `./journeys` directory.
2. Push the recording and journey together:

   ```bash
   proxymock cloud push snapshot --in ./cloud-recording --browser ./journeys \
     --name browser-stock-demo
   ```

3. Deploy the changed demo with `REGRESSION=1` at the same URL. Open the replay launcher for the snapshot at `/replay-launcher?snapshotId=<snapshot id>` and pick **Browser journeys** under **Start from**; see [From the dashboard](./run-in-cluster.md#from-the-dashboard). Set the **Frontend URL**, choose the cluster, and leave **Answer the frontend's API calls from the recording** on. Check that the journey passes.
4. Run again with **Answer the frontend's API calls from the recording** turned off. In the report, open **Journeys**, expand `shopper checks stock`, and open the `check stock` step. Look for the failed text assertion and the changed `GET /api/stock` response. Open the trace to compare the rendered text with the recorded API response.

> **Coding agent prompt**
>
> Prepare the snapshot push command and the dashboard settings for the recorded and live runs. After the runs finish, compare the two reports and locate the Playwright step and API response that explain the failure.

### Start the same run from the CLI

`proxymock cloud replay --browser` starts the same run with a Speedscale Cloud login and no kubeconfig. Set `DEMO_FRONTEND` to the shared frontend URL and `DEMO_CLUSTER` to the cluster name registered in Speedscale Cloud:

```bash
proxymock cloud replay --in ./cloud-recording --browser ./journeys \
  --cluster "$DEMO_CLUSTER" --target "$DEMO_FRONTEND" --wait
```

The run lands in Speedscale Cloud as a report with a dashboard link. Add `--no-mocks` to repeat the live API comparison. For a direct Kubernetes run with your kubeconfig, see [Run journeys in a cluster](./run-in-cluster.md#from-the-command-line).

## Run the journey in CI

Commit the demo, the recording and the journey to a repository. The CI job installs Playwright from the journeys folder's own `package.json`, so give the folder one:

```bash
cd journeys
npm init -y
npm install -D @playwright/test
cd ..
```

The proxymock GitHub Action and GitLab component run browser journeys when `browser` names the journeys directory. They start the frontend with `app-command`, answer its API calls from the recording, install the Playwright browsers, and keep the traces and screenshots with the job's artifacts:

<Tabs>

<TabItem value="github" label="GitHub">

```yaml
      - uses: speedscale/proxymock-action@v1
        with:
          api-key: ${{ secrets.SPEEDSCALE_API_KEY }}
          in: recording
          app-command: npm install && node demo.mjs
          app-port: 8080
          browser: journeys
```

</TabItem>

<TabItem value="gitlab" label="GitLab">

```yaml
include:
  - component: gitlab.com/proxymock/ci/replay@1
    inputs:
      image: node:22
      in: recording
      app-command: npm install && node demo.mjs
      app-port: 8080
      browser: journeys
```

</TabItem>

</Tabs>

`proxymock ci init github --in recording --browser journeys --app-command "npm install && node demo.mjs" --app-port 8080` writes the same workflow, and `gitlab` in place of `github` writes the GitLab job. Add `--dry-run` to print it first, or `--heal` to open a pull request with healed locators when a journey fails because its element moved.

The same pipeline can also review changed screenshots in a pull request, run against preview deployments, and report a check on the commit. See [Browser journeys in CI/CD](../../proxymock/guides/cicd.md#browser-journeys).

## Go further

The stock journey uses a small part of what browser journeys can do. Each of these works with the same recording and journey:

- **Run more browsers and devices.** Add `--browser-engines chromium,firefox,webkit` or `--browser-devices "iPhone 15"`, retry flaky journeys, record video and shard across CI jobs. See [Playwright config and run settings](./playwright-config.md).
- **Scan for accessibility problems.** Install `@axe-core/playwright` and add `--browser-a11y` to scan every page the journey shows. Add `--browser-a11y-fail-on serious` to fail the journey on serious violations. See [Accessibility scans](./playwright-config.md#accessibility-scans).
- **Compare screenshots.** Add `toHaveScreenshot()` to the step and review changed images in a pull request. See [Screenshots and ARIA snapshots](./playwright-config.md#screenshots-and-aria-snapshots).
- **Track flaky journeys.** `proxymock journeys history` ranks journeys by how often they pass, and `proxymock journeys quarantine` stops a flaky one from failing the run. See [Compare runs](./run-locally.md#compare-runs) and [Quarantine flaky journeys](./run-locally.md#quarantine-flaky-journeys).
- **Start signed in.** Reuse a storage state, mint fresh tokens, sign in as several roles, and fill authenticator codes, passkeys and single sign-on. See [Start signed in](./write-journeys.md#start-signed-in).
- **Write journeys without a recorder.** Explore a recorded user session, describe a journey in plain language, or let a model recover from a moved element during the run. See [Explore and heal journeys](./explore-and-heal.md).
- **Hand the work to a coding agent.** The proxymock MCP server's replay tools run journeys and the `browser-journey-tests` skill teaches an agent to write them. See [From a coding agent](./run-in-cluster.md#from-a-coding-agent).
