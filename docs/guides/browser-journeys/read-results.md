---
title: Read the results
description: "Read a browser journey replay in the Speedscale report: the Journeys tab's verdicts, steps and the calls each step made, the calls the recording could not answer or the real API answered differently, web vitals, the failed journey's screenshot and trace viewer, and the goals that pass or fail the replay."
sidebar_position: 4
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# Read the results

A replay that ran journeys gets a **Journeys** tab in its report. The tab's badge counts the journeys that failed.

![The report's Journeys tab for a replay of three journeys: 2 passed, 1 failed, with p95 LCP, FCP, TTFB and CLS chips. The expanded journey "shopper pages through the items" lists its steps with their category: Navigate to "/" with 1 call, the test.step "load the item list" with its click (1 call) and expect, and the test.step "load the next page" with 1 call, followed by the web vitals of its last page](./images/report-journeys-tab.png)

## Debug a failed browser journey

Follow a failed Playwright step to its screenshot, trace, and related API calls.

<video controls playsInline preload="none" aria-label="Debug a failed browser journey" style={{width: '100%', maxWidth: 800, aspectRatio: '16 / 9'}}>
  <source src={useBaseUrl('/videos/guides/speedscale-debug-failed-browser-journey.mp4')} type="video/mp4" />
  <track kind="captions" src={useBaseUrl('/videos/guides/speedscale-debug-failed-browser-journey.en.vtt')} srcLang="en" label="English" />
  <a href={useBaseUrl('/videos/guides/speedscale-debug-failed-browser-journey.mp4')}>Download the video</a>
</video>

## Journeys

The top of the tab counts the journeys that passed, failed and were skipped. Each row is one journey in one project, so a journey that ran in two browsers has two rows:

| Column | Shows |
|---|---|
| Result | **Passed**, **Failed** or **Skipped**, as Playwright reported it. A journey that ran out of time says **Timed out**. A journey that failed and then passed on a retry is marked flaky, with how many attempts it took. A journey that [recovered](./explore-and-heal.md#recover-during-the-run) a lost locator lists each recovered step with the old and new locator. |
| Journey | The test's title, with the first line of its error when it failed, and its likely cause. When the journeys ran in named projects, the title starts with the project, such as `[firefox] shopper checks out`. |
| Spec | The spec file and line the test starts on. |
| Duration | How long the journey ran. |
| Requests | How many requests the browser made during the journey. |

A failed journey's likely cause is one of four: **Environment** when the browser could not start or reach the frontend, **Mock gap** when the frontend made a call the recording could not answer, and **App regression** when the real API answered differently from the recording or every call was answered as recorded, so the frontend itself, or a journey that no longer fits a changed page, is what remains. A locator that no longer finds its element can be repaired with [`proxymock journeys heal`](./explore-and-heal.md#heal-a-journey-whose-element-moved).

## Steps and the calls behind them

Expand a journey to see its steps in the order they ran, nested as Playwright reported them. Each step shows its category (`pw:api` for a Playwright action, `test.step` for a step you named, `expect` for an assertion), its title, its duration and how many calls it made. A step that failed shows its error.

Each call the browser made is credited to the step that caused it; see [Name the steps](./write-journeys.md#name-the-steps). Under the step that made them, the tab names:

- **Calls the recording could not answer.** With mocks on, these went to the real host or failed. Either way the journey did not run on recorded data, so record them or check why the frontend made them.
- **Calls the real API answered differently from the recording.** With mocks off, these are the calls whose real response differs from the recorded one, with what differed in brackets, such as `(Status Code)` or `(Body JSON)`.

A call that no step claims, such as one made before the first action, is listed in a box under the steps instead.

## Web vitals

Under the steps, the tab shows the web vitals of the last page the journey was on:

| Vital | Measures |
|---|---|
| LCP | Largest Contentful Paint: when the largest image or text block showed. |
| FCP | First Contentful Paint: when the first text or image showed. |
| TTFB | Time to First Byte: how long the page's own request took to start answering. |
| CLS | Cumulative Layout Shift: how much the page's content moved while it loaded. |

Above the table, the tab shows each vital's p95 across all journeys.

## Accessibility

A replay that [scans for accessibility violations](./playwright-config.md#accessibility-scans) shows, under each journey's steps, the violations its pages had, worst first. Each names the axe rule, linked to its explanation, its impact, the page and how many elements break it, with selectors for the first few. A journey whose pages had none says how many pages were scanned. Above the table, the tab shows the run's totals: violations, critical, serious and pages scanned. A journey that failed because of a violation at or above `failImpact` has an error that starts with `accessibility:`.

## History

When the snapshot has been replayed with journeys before, each journey shows a strip of its recent runs, oldest first, with the current report highlighted, how often it passed, and its flake rate over them. The flake rate counts the runs the journey passed only on a retry plus the times it went from passing to failing or back. A journey that passed on a retry, or flipped at least twice, is marked **Flaky**. Select a run in the strip to open that report's **Journeys** tab. An expanded journey names the last report it failed in, with the error. **Snapshot** spans the reports of this report's snapshot. **Service** spans the reports of its service instead, for pipelines that push a new snapshot on every run. The history covers up to the last 20 replays that ran journeys.

## Quarantine

A quarantined journey still runs in every browser replay your team starts and is reported, but it cannot fail the replay, its goals or CI. Quarantine a flaky or broken journey that cannot be fixed right away, so it stops failing everyone's replays while it is fixed.

Expand a journey that failed, flaked or is marked **Flaky**, and select **Quarantine**. Give a reason, such as a ticket or the flake rate, and when the quarantine ends: after 7, 14 or 30 days, or when released. A quarantine applies to the journey in that Playwright project, in every replay of every snapshot from then on. Quarantines are logged in the activity feed.

A journey that ran quarantined is marked **Quarantined**, with the reason, and counted apart in the summary: it is in neither the passed nor the failed journeys. When the journey is fixed, expand it and select **Release quarantine**, so it can fail replays again.

A replay started from proxymock also carries the workspace's own quarantine file; see [Quarantine flaky journeys](./run-locally.md#quarantine-flaky-journeys).

## A failed journey's files

Playwright keeps a screenshot, a trace and an error context for each failed journey, and the expanded journey shows them. When the journeys' config or the run asks for them, it also keeps videos, and traces of journeys that passed. Files of failed attempts are kept first, so videos of passing runs never crowd them out. The files are not redacted: they show what the page showed.

![A failed journey's files in the Journeys tab: the web vitals of its last page, the screenshot Playwright took when the journey failed (the demo shop with its item list but no Checkout button), an Open trace button, download buttons for the screenshot, error context and trace, and the npx playwright show-trace command](./images/report-failed-journey-files.png)

- **Screenshot.** The page as it was when the journey failed, shown under the steps.
- **Video.** A recording of the journey, which plays in the tab. See [Video](./playwright-config.md#video).
- **Screenshot comparison.** When a `toHaveScreenshot` comparison fails, the image the run took is kept. **Accept as baseline** stores it with the snapshot's journeys, so the next replay compares against it. See [Screenshots and ARIA snapshots](./playwright-config.md#screenshots-and-aria-snapshots).
- **Open trace.** Opens the trace in Playwright's trace viewer inside the dashboard. The viewer replays the journey action by action, with a snapshot of the page before and after each one, the console, the network calls and the error. The trace is read in your browser and is not sent anywhere else.
- **Downloads.** Each file also downloads under its own name, for example to open a trace on your machine:

```bash
npx playwright show-trace trace.zip
```

![The trace viewer open in the dashboard on the failed journey "shopper sees a checkout button": the action list shows the named step "go to checkout" and its failed Expect "toBeVisible", the snapshot pane shows the demo shop page at that moment, and the Call tab shows the Checkout button locator and the 3.1 second duration](./images/report-trace-viewer.png)

A cloud-free cluster replay keeps these files in the cluster instead, and `proxymock cluster replay start --wait` downloads them; see [Run journeys in a cluster](./run-in-cluster.md#from-the-command-line).

## Calls in the rest of the report

Every request the browser made is traffic in the report, tagged with its journey and step, so the report's other tabs work on it. On the **Errors** tab, each call that failed shows as a **Browser Call** assertion. [Mocks and real APIs](./mocks-and-real-apis.md#how-each-call-is-scored) explains which calls pass.

## Goals

A replay passes or fails on its goals, like any other replay. These metrics are available for goals on a journey replay:

| Metric | Value |
|---|---|
| `browserJourneyPassPct` | The percentage of journeys that passed, skipped and quarantined journeys left out. A flaky journey counts as passed unless the run sets `failOnFlaky`. |
| `browserJourneyPassCount`, `browserJourneyFailCount`, `browserJourneyTotalCount` | The number of journeys that passed, failed and ran, quarantined journeys left out. |
| `browserJourneyQuarantinedCount` | The number of journeys that ran quarantined. |
| `browserMockMissCount` | Calls the journeys made that the recording did not answer, each counted once per journey: misses and passthroughs, and in an [isolation test](./isolation-test.md) also calls that never reached the mocks and same-origin streams it refused. |
| `browserLcpP50`, `browserLcpP95`, `browserLcpMax` | Largest Contentful Paint across journeys, in milliseconds. |
| `browserFcpP50`, `browserFcpP95`, `browserFcpMax` | First Contentful Paint across journeys, in milliseconds. |
| `browserTtfbP50`, `browserTtfbP95`, `browserTtfbMax` | Time to First Byte across journeys, in milliseconds. |
| `browserClsP50`, `browserClsP95`, `browserClsMax` | Cumulative Layout Shift across journeys. |
| `browserA11yViolationCount` | Accessibility violations across journeys, counting each rule once per page. Only when the run scans. |
| `browserA11yCriticalCount`, `browserA11ySeriousCount` | Those of critical and of serious impact. |
| `browserA11yPagesScanned` | The pages the scan checked. |

The accessibility metrics are missing, not zero, when the run did not scan or could not load axe-core, so a goal on them fails rather than passing by accident.

For example, to fail the replay when any journey fails or when p95 LCP is over 2.5 seconds:

```json
"rules": [
  { "metricName": "browserJourneyPassPct", "type": "TOO_LOW", "value": 100, "action": "ALERT" },
  { "metricName": "browserLcpP95", "type": "TOO_HIGH", "value": 2500, "action": "ALERT" }
]
```

See [Goals](../../reference/configuration/goals.md) for how goals work.
