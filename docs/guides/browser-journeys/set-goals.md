---
title: Set browser test goals
description: "Define successful browser journeys, add pass rate, execution count, mock coverage and web vital goals in the dashboard or proxymock, save a reusable test config, and understand why passing journeys can still miss a replay goal."
---

# Set browser test goals

Before running a browser test, decide what the user must accomplish and what makes the whole run acceptable. For a checkout, that might mean the shopper sees an order confirmation, every required journey runs and passes, and the confirmation page renders within your team's budget.

The screenshots use example checkout data and measurements. To start with a runnable app and recorded API responses, follow [Test a frontend from local recording to Cloud replay](./local-to-cloud.md).

## Define the user outcome

Write an assertion for the result the shopper should see. A recorded click alone does not prove checkout worked:

```ts
await test.step('complete checkout', async () => {
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();
});
```

Choose the browser projects and devices that must pass. Give important pages their own journeys when you need performance measurements for each one: web vitals describe the journey's last page.

Three checks answer different questions:

| Check | What it establishes | Example |
|---|---|---|
| Playwright assertion | The user flow behaves as expected. | The confirmation heading appears. |
| Browser Call assertion | The API call was answered from the recording, or its real response matched the recorded response. | A changed order response fails an API comparison. |
| Replay goal | The run meets a configured acceptance criterion. | Every executed journey passes and p95 LCP is at most 2500 ms. |

A passing Playwright test does not prove every API call matched or that the page was fast enough. Goals make those additional requirements part of the replay verdict.

## Choose the acceptance criteria

Start with a few goals you can explain. This example has a cart journey and a checkout journey in one browser. It expects at least two executed journeys, all of them passing, complete mock coverage, and budgets for rendering and layout movement:

| Requirement | Metric | Fail when | Value |
|---|---|---|---|
| Every executed journey passes | `browserJourneyPassPct` | is less than | `100` percent |
| At least two journeys execute | `browserJourneyTotalCount` | is less than | `2` |
| The recording answers every required call | `browserMockMissCount` | is greater than | `0` |
| LCP p95 stays within the budget | `browserLcpP95` | is greater than | `2500` ms |
| CLS p95 stays within the budget | `browserClsP95` | is greater than | `0.1`, with no unit |

Set the count to match your suite and selected projects. Skipped and quarantined journeys are excluded from both the executed count and the pass percentage. Each journey in each Playwright project counts separately. A minimum count can catch a reduced suite, but does not prove that every named flow ran. Review the minimum when intentionally changing the suite or quarantining a journey. A flaky journey counts as passed unless **Fail the run when a journey is flaky** is enabled.

Use the mock miss goal when running with recorded responses. To require live API responses to match the recording in a cloud report, add **Assertions - Success Percent**, **is less than**, `100` as well. This scores API assertions separately from Playwright results; see [how each call is scored](./mocks-and-real-apis.md#how-each-call-is-scored).

These browser metrics measure the whole run. Leave their endpoint and method filters empty. An endpoint filter does not turn LCP into a measurement of one page. Run separate browser or device suites when they need different performance budgets.

## Set goals in the dashboard

Open the [replay launcher on a snapshot that carries journeys](./run-in-cluster.md#from-the-dashboard), choose **Browser journeys**, and set the frontend and cluster.

1. Expand **Test settings**. Check the browser, device and retry settings. Under **Pass goals**, the template starts with **Browser journeys passing** set to at least **100%**.
2. Select **All settings**, then the **Goals** tab.
3. Select **Add** for each new goal. Search the metric picker for **Browser**. For LCP, choose **Browser - Largest Contentful Paint - 95th Percentile**, **is greater than**, and `2500`. For CLS, choose **Browser - Cumulative Layout Shift - 95th Percentile**, **is greater than**, and `0.1`.
4. Add the execution count and mock miss goals from the table. Leave the browser goals' endpoint and method filters empty.
5. Select **Apply to this run**. Check the **Pass goals** summary before starting.

![Expanded browser Test settings with browser run controls and pass goals](./images/launcher-test-settings.png)

The launcher describes what must pass. The Goals editor describes what fails: an LCP budget of at most 2500 ms becomes **is greater than 2500** in the editor.

![The Goals editor with browser pass percentage, LCP and fractional CLS thresholds](./images/browser-goal-editor.png)

Edits apply to this replay only. To reuse them, select **Save as test config**, enter a **Test config name**, and select **Save test config**. Choose that saved config for subsequent runs. The **Advanced** tab shows the same goals as the config's `rules` array.

![Saving the browser acceptance criteria as a reusable test config](./images/browser-goal-save.png)

## Set the same goals in proxymock

In `proxymock web`, open **Test Configs** under **Config** and copy a built-in config or open your own. In the **Verdict** section's **Goals** editor, select **+ Goal**, choose the metric and comparison, and enter the threshold. **Save config** writes the workspace file. **{ } JSON** shows what was saved; see [the test config editor](../../proxymock/guides/test-configs.md#edit-goals-assertions-load-groups-and-credentials).

![Browser goal metrics and thresholds in the proxymock test config editor](./images/proxymock-browser-goals.png)

For a config you keep in source control, create `proxymock/testconfigs/` and save this as `proxymock/testconfigs/browser-checkout.json`:

```json title="proxymock/testconfigs/browser-checkout.json"
{
  "id": "browser-checkout",
  "generator": {
    "browser": { "enabled": true, "workers": 1 }
  },
  "rules": [
    { "metricName": "browserJourneyPassPct", "type": "TOO_LOW", "value": 100, "action": "ALERT" },
    { "metricName": "browserJourneyTotalCount", "type": "TOO_LOW", "value": 2, "action": "ALERT" },
    { "metricName": "browserMockMissCount", "type": "TOO_HIGH", "value": 0, "action": "ALERT" },
    { "metricName": "browserLcpP95", "type": "TOO_HIGH", "value": 2500, "action": "ALERT" },
    { "metricName": "browserClsP95", "type": "TOO_HIGH", "value": 0.1, "action": "ALERT" }
  ]
}
```

Keep the frontend running. Start the mock server in one terminal:

```bash
proxymock mock --in <recording> --no-passthrough
```

Run the journeys and apply the config in another:

```bash
proxymock replay --in <recording> --browser ./journeys \
  --test-against http://localhost:3000 --browser-proxy http://localhost:4140 \
  --test-config ./proxymock/testconfigs/browser-checkout.json
```

The explicit `--test-config` applies the goals as gates. A failed journey or missed goal makes the local command exit nonzero. To use the same config in a cluster:

```bash
proxymock cluster replay start --in <recording> --browser ./journeys \
  --target http://shop-frontend.web:80 \
  --test-config ./proxymock/testconfigs/browser-checkout.json --wait
```

Use the frontend URL as the cluster reaches it. `--wait` returns nonzero when the run misses its goals.

## Read a missed goal

Suppose both journeys pass, the recording answers their calls, and LCP p95 is 2600 ms. The Playwright result is **2 passed**, but the replay says **Missed Goals** because the LCP goal requires at most 2500 ms. Inspect the report's goal results for the measured value and expected limit, then open **Journeys** for the page and its web vitals.

![An example report with passing browser journeys and a missed LCP performance goal](./images/report-browser-goal-missed.png)

![The same example report's Journeys tab showing two passed journeys and LCP p95 of 2600 ms](./images/report-browser-journeys-passing.png)

Repeat a run of the same build to understand normal variation before choosing budgets. Keep the frontend build, browser, device, worker count, blocking rules and mock mode consistent. A mocked replay measures rendering with recorded API responses; a live API run also includes the current backend's behavior. With very few samples, p95 can be the slowest sample.

A missing metric is not a measured zero. Check the goal's status and reason, whether the journey reached the page, and whether the selected browser supports that metric. INP needs an interaction; INP, TTI and TBT need Chromium. Accessibility goals need the scan enabled. Keep the execution count goal so skipped or quarantined journeys cannot look like complete coverage from the pass percentage alone.

When fixed budgets are stable, add [goals relative to the previous release](./read-results.md#compare-with-the-previous-release). [Read the results](./read-results.md#goals) lists all browser metrics, and [Goals](../../reference/configuration/goals.md) explains the comparisons.
