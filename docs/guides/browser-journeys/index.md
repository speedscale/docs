---
title: Browser Journeys
description: "Run your Playwright front-end tests through a Speedscale or proxymock replay: Chromium, Firefox or WebKit drives your frontend, the frontend's API calls are answered from a recording or sent to the real APIs, and the report shows each journey's steps, the calls each step made, web vitals, and a screenshot and trace of every failure."
sidebar_label: Overview
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# Browser Journeys

A browser journey is a Playwright test that clicks through your frontend the way a user does: open the shop, add an item, check out. Speedscale runs your journeys as a replay, in Chromium, Firefox or WebKit, against the frontend you name, and reports how each one went.

A Playwright spec describes the user's actions and what the page should show afterward. An API recording supplies the request and response pairs behind those actions. In a mocked checkout journey, for example, Chromium loads the frontend build you want to test. When the shopper clicks **Checkout**, the proxy can return a recorded order response, and Playwright checks that the page displays the confirmation. [How Playwright tests work](https://playwright.dev/docs/writing-tests)

Use recorded responses when you want to isolate a frontend change or make a test repeatable without deploying the API tier. Use live responses when you want to test the frontend and API together. You can use the same spec in both modes and compare the results. [How mocks and live API comparisons work](./mocks-and-real-apis.md)

Browser journey replays give you:

- **No API tier to deploy.** The browser's calls to your APIs can be answered from a recording, so the frontend runs on its own with realistic data.
- **Each step tied to the calls it made.** The report credits every request the browser sent to the Playwright action or step that caused it, and flags the calls the recording could not answer.
- **Real APIs checked against the recording.** With mocks off, the browser calls the real APIs and the report names the calls whose answer differs from the recording.
- **Web vitals as goals.** Largest Contentful Paint, First Contentful Paint, Time to First Byte and Cumulative Layout Shift are measured on every journey and can fail the replay like any other goal.
- **A screenshot and trace of every failure.** Playwright keeps them for failed journeys, and videos when you ask for them. The report shows the screenshot, plays the video and opens the trace in Playwright's trace viewer, without the trace leaving your browser.

## Watch Browser Journeys in action

See how a Playwright journey runs against live APIs or recorded responses. Then [read the results](./read-results.md) to find the requests behind each step.

<video controls playsInline preload="none" aria-label="Speedscale Browser Journeys" style={{width: '100%', maxWidth: 800, aspectRatio: '16 / 9'}}>
  <source src={useBaseUrl('/videos/guides/speedscale-browser-journeys.mp4')} type="video/mp4" />
  <track kind="captions" src={useBaseUrl('/videos/guides/speedscale-browser-journeys.en.vtt')} srcLang="en" label="English" />
  <a href={useBaseUrl('/videos/guides/speedscale-browser-journeys.mp4')}>Download the video</a>
</video>

## How a journey replay runs

1. The generator runs your spec files with the Playwright test runner, using the `playwright.config` at the root of your journeys when there is one. Browsers run headless, in Chromium unless your config or the run names others. Relative URLs in a spec, such as `page.goto('/')`, resolve against the frontend URL you give the replay.
2. The browser's traffic goes through a proxy. With mocks on, a responder answers the frontend's calls to the hosts the recording knows from the recording and passes every other host through. With mocks off, it sends every call to the real API and notes the recorded call it matches.
3. Every request the browser makes is recorded as traffic, tagged with its journey and step, so the report's usual views work on it.
4. Each journey passes or fails as Playwright decides. The replay's goals decide whether the replay as a whole passes.

## Where journeys run

Start locally while you write or debug a journey. Move it into CI to check changes on each pull request, or run it in Kubernetes when the frontend is reachable from that cluster. A Cloud replay still runs the browser in your registered cluster and saves a report your team can open in Speedscale. [How Playwright runs in CI](https://playwright.dev/docs/ci)

| Where | How | Use it to |
|---|---|---|
| Your machine | `proxymock replay --browser` | Write and debug journeys against a local frontend. See [Run journeys on your machine](./run-locally.md). |
| Your machine or CI, then Speedscale cloud | `proxymock replay --browser --upload` | Share a local or CI run as a report with the Journeys tab and its history. See [Upload a local run to Speedscale](./upload-local-runs.md). |
| Your cluster, from the command line | `proxymock cluster replay start --browser` | Run journeys against a frontend deployed in Kubernetes, with or without Speedscale cloud. See [Run journeys in a cluster](./run-in-cluster.md#from-the-command-line). |
| Your cluster, from the dashboard | The replay launcher, on a snapshot that carries journeys | Start the same run from Speedscale cloud and read it as a report. See [Run journeys in a cluster](./run-in-cluster.md#from-the-dashboard). |
| Your cluster, through Speedscale cloud from the command line | `proxymock cloud replay --browser` | Run journeys in a registered cluster with no kubeconfig, and read the run as a report. See [Run journeys in a cluster](./run-in-cluster.md#through-speedscale-cloud). |
| A CI pipeline | The proxymock GitHub Action or GitLab component, with `browser` set | Run journeys on every pull request or merge request. See [CI/CD](../../proxymock/guides/cicd.md#browser-journeys). |
| A coding agent | The proxymock MCP server's replay tools, with `browser` set | Let an agent run and fix journeys. See [From a coding agent](./run-in-cluster.md#from-a-coding-agent). |

## Try it

Record a journey and the API calls behind it, then replay the journey with those calls answered from the recording:

```bash
proxymock record --browser http://localhost:3000
```

Click through the journey in the Chromium window that opens, then close it. proxymock saves the recording, writes the journey as a Playwright spec in its `journeys` folder, and prints the two commands that replay it. Run the first in one terminal and the second in another:

```bash
proxymock mock --in <recording>
```

```bash
proxymock replay --in <recording> --browser <recording>/journeys \
  --test-against http://localhost:3000 --browser-proxy http://localhost:4140
```

## Next steps

- [Test a frontend from local recording to Cloud replay](./local-to-cloud.md) uses the mock-lab demo shop for API mocking, live API comparison, failure diagnosis, heal, and a Speedscale Cloud report.
- [Write journeys](./write-journeys.md): what a spec needs, how steps are named, and how to start a journey signed in.
- [Playwright config and run settings](./playwright-config.md): your own config, browsers and devices, retries, video, sharding, screenshot baselines and accessibility scans.
- [Explore and heal journeys](./explore-and-heal.md): write a journey from a recorded user session, and repair one whose element moved.
- [Run journeys on your machine](./run-locally.md) and [in a cluster](./run-in-cluster.md).
- [Read the results](./read-results.md): the Journeys tab, the calls behind each step, web vitals and goals.
- [Mocks and real APIs](./mocks-and-real-apis.md): how each call the browser makes is answered and scored.
- [Browser test config reference](../../reference/configuration/browser.md): every `generator.browser` setting.

To capture a browser's traffic by hand through Firefox instead, see [Capture browser traffic with proxymock](../browser.md).
