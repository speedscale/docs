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
- **Web vitals as goals.** Largest Contentful Paint, Interaction to Next Paint, time to interactive, Total Blocking Time, First Contentful Paint, Time to First Byte and Cumulative Layout Shift are measured on every journey and can fail the replay like any other goal, either above a fixed limit or by getting slower than the previous release.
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

Before the first run, [set browser test goals](./set-goals.md): assert the user outcome, require the journeys to execute and pass, and choose budgets for rendering and API coverage.

![The Journeys tab with journey results, named steps and web vitals](./images/report-journeys-tab.png)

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

## Commands at a glance

These commands record, run, write and maintain journeys. Each one links to the guide that covers it. The table above covers where a run happens; this one covers the work around it.

| Command | Use it to | Needs | In the dashboard |
|---|---|---|---|
| [`proxymock record --browser <url>`](./write-journeys.md#record-a-journey) | Record a new journey by clicking through it, together with the API calls behind it. | The frontend and its backend running. | No |
| [`proxymock journeys record`](./isolation-test.md#record-the-test) | Record the backend while your existing journeys run, and write an isolation test of the frontend. | Your journeys, and the live frontend and backend. | No |
| [`proxymock replay --browser`](./run-locally.md) | Run journeys, with their API calls answered from a recording or sent to the real APIs. See [Where journeys run](#where-journeys-run) for the cluster and cloud commands. | Journeys and a frontend. | The replay launcher, on a snapshot that carries journeys |
| [`proxymock journeys explore`](./explore-and-heal.md#explore-a-recorded-session) | Write a journey from one recorded user session. | A recording. | **More actions → Inspect data → Browser journeys → Explore journeys** on a snapshot |
| [`proxymock journeys create`](./explore-and-heal.md#write-a-journey-from-a-description) | Have a model write a journey from a description. | A model, and a recording or `--live`. | **More actions → Inspect data → Browser journeys → Create journey** on a snapshot |
| [`proxymock journeys discover`](./explore-and-heal.md#discover-journeys-without-a-recording) | Crawl a frontend that has no recording yet and plan the journeys to test. | A model and the live backend. | No |
| [`proxymock journeys heal`](./explore-and-heal.md#heal-a-journey-whose-element-moved) | Propose a new locator for a step whose element moved. | A recording, and a run in which the journey passed. | **Heal** on a failed journey in a report's **Journeys** tab |
| [`--browser-recover-model`](./explore-and-heal.md#recover-during-the-run) on `proxymock replay` | Let a model find a step's element during the run when its locator finds nothing. | A model. | [`recover.enabled`](../../reference/configuration/browser.md#recovery) in the test config |
| [`--browser-review-model`](./page-review.md) on `proxymock replay` | Find typos, wrong prices, covered text and other mistakes on the pages the journeys open. | A model that reads images. | [**Review page content**](./page-review.md#in-a-cluster-or-speedscale-cloud) in the replay form |
| [`--browser-answer-model`](./check-ai-answers.md) on `proxymock replay` | Judge what an AI chat or a search in your app answered, against criteria the journey states in plain English. | A model, and journeys that attach their answers. | Nothing to turn on: the replay asks your tenant's configured model |
| [`proxymock journeys history`](./run-locally.md#compare-runs) | See how each journey did across recent runs, and which ones are flaky. | Earlier replay output. | The [history](./read-results.md#history) strip beside each journey in a report's **Journeys** tab |
| [`proxymock journeys affected`](./affected-journeys.md) | List the journeys your code changes can affect, and run only those with `--browser-affected`. | A git repository and a run in which the journeys passed. | No |
| [`proxymock journeys quarantine`](./run-locally.md#quarantine-flaky-journeys) | Keep a flaky journey from failing replays while it is fixed. | A journey title. | [**Quarantine**](./read-results.md#quarantine) on an expanded journey in a report's **Journeys** tab |
| [`proxymock journeys findings`](./page-review.md#accept-a-finding-that-is-right) | Accept a page review finding that is right as it is, so it no longer counts. | A replay that reviewed its pages. | [**Accept**](./read-results.md#page-review) on a finding in a report's **Journeys** tab |
| [`proxymock journeys screenshots`](./playwright-config.md#review-changed-screenshots) | Accept or reject the screenshots a replay found changed. | A replay that compared screenshots. | No |

Explore, create and heal in the dashboard run in your cluster, with every API call answered from the snapshot; see [In the dashboard](./explore-and-heal.md#in-the-dashboard). A quarantine set in the dashboard applies to every replay your team starts, while `proxymock journeys quarantine` writes the workspace's quarantine file. proxymock web's **Journeys** view and the proxymock MCP server's `browser_journeys` tool run most of these too; each guide says which.

## Try it

Start with [proxymock installed and initialized](../../proxymock/getting-started/installation.md), a running frontend and backend, and [Playwright with Chromium installed](./run-locally.md#before-you-start). For a runnable example, use the [demo shop walkthrough](./local-to-cloud.md). Record a journey and the API calls behind it, then replay the journey with those calls answered from the recording:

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

Add assertions for what the user should see to the generated spec, then [set goals and save a test config](./set-goals.md). Reuse it with `--test-config` so the replay checks acceptance criteria as well as the journey's assertions. Open the results in `proxymock web` to see each journey and its calls.

## Next steps

- [Test a frontend from local recording to Cloud replay](./local-to-cloud.md) uses the mock-lab demo shop for API mocking, live API comparison, failure diagnosis, heal, and a Speedscale Cloud report.
- [Write journeys](./write-journeys.md): what a spec needs, how steps are named, and how to start a journey signed in.
- [Check prices with a CSV](./scenarios.md): run one journey for many products, quantities and discounts, and check each total to the cent.
- [Review page content](./page-review.md): find typos, wrong prices, covered text and other mistakes no assertion checks for.
- [Check AI chat and search answers](./check-ai-answers.md): ask an assistant a question and check the answer against criteria in plain English.
- [Set browser test goals](./set-goals.md): choose acceptance criteria, add them in the UI, save a reusable config, and interpret a missed goal.
- [Playwright config and run settings](./playwright-config.md): your own config, browsers and devices, retries, video, sharding, screenshot baselines and accessibility scans.
- [Explore and heal journeys](./explore-and-heal.md): write a journey from a recorded user session, and repair one whose element moved.
- [Run journeys on your machine](./run-locally.md) and [in a cluster](./run-in-cluster.md).
- [Read the results](./read-results.md): the Journeys tab, the calls behind each step, web vitals and goals.
- [Mocks and real APIs](./mocks-and-real-apis.md): how each call the browser makes is answered and scored.
- [Chaos rules in browser journeys](./chaos.md): give each journey its own API failure, such as a 503, a slow call or a `null` field, and check that the page copes.
- [Browser test config reference](../../reference/configuration/browser.md): every `generator.browser` setting.

To capture a browser's traffic by hand through Firefox instead, see [Capture browser traffic with proxymock](../browser.md).
