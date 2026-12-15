---
description: "Define success criteria for your tests with Speedscale by setting goals that trigger report failures to ensure optimal performance in CI/CD pipelines"
sidebar_position: 4
---

# Goals

A goal defines a condition that fails the replay: a metric, a comparison and a threshold. If any configured condition is true when the replay completes, the report misses its goals. Use goals to make your acceptance criteria part of a CI/CD gate.

The editor describes failure conditions. For example, **is greater than 2500 ms** means the metric must stay at or below 2500 ms to pass. The replay launcher summarizes the corresponding passing condition.

## Examples

Let's create a useful example for our application. On the test config's **Goals** tab, click **Add** for each goal, then pick a metric and comparison, enter a value and, optionally, an endpoint filter.

![The Goals tab with six goals for latency percentiles, total requests, assertion success and requests per second](./goals-example.png)

Reports run with this test config fail if any of these conditions is true when the replay completes.

| Fail when                           | Reasoning               |
|-------------------------------------|-------------------------|
| Any location 50% latency > 500ms    | Most users should have a fast experience with responses less than 500 ms. |
| /cart location 95% latency > 3000ms | The cart is especially important and the majority of users should get a response in less than 3 seconds. |
| /cart location 99% latency > 5000ms | Virtually all users should see a cart response within 5 seconds or we risk them clicking away, losing the company money. |
| /payment requests < 1               | This replay should contain at least one call to the /payment endpoint to ensure it's tested. |
| successful assertions < 99%         | Of the assertions being run, basically all of them should pass. |
| RPS < 30                            | There is a business requirement that my application can handle at least 30 requests per second. |

## Browser journey goals

Browser journeys report pass percentage, executed journey counts, mock misses, web vitals and accessibility scan results. [Set browser test goals](../../guides/browser-journeys/set-goals.md) shows how to choose acceptance criteria, add goals in the dashboard or proxymock editor, save the config, and run it with `--test-config`.

For example, fail when `browserJourneyPassPct` is less than `100`, `browserJourneyTotalCount` is less than your expected minimum, or `browserLcpP95` is greater than `2500` ms. CLS goals use a unitless value, such as `0.1`. Browser goals measure the whole run, so leave endpoint and method filters empty. [Browser metrics](../../guides/browser-journeys/read-results.md#goals) lists the available metrics and their units.

## LLM streaming goals

A replay that sends streamed LLM requests reports time to first token, inter-token latency, request latency and token rates, so goals can hold a model server to them, for example `llmTtftP95` too high at `800`. See [LLM Streaming Metrics](../../guides/replay/llm-streaming-metrics.md) for every metric name and its definition.

## LLM answer quality goals

A replay of LLM traffic also reports whether the answers are still right: `llmToolCallMatchPct`, `llmDivergencePct` and `llmFailurePct`. Use **too low** on the tool-call match rate and **too high** on the other two, for example `llmToolCallMatchPct` too low at `100`.

These goals are evaluated on a cloud report, on a cluster replay with no Speedscale cloud, and by `proxymock replay --test-config`. A goal on a rate that nothing was scored for fails and is shown as `not scored` with the reason, for example when the replay had no LLM traffic or no answer called a tool. The rates are measured for the whole run, so leave the goal's location and method empty. See [Regression Test a Model Swap](../../proxymock/guides/llm-eval-gate.md#gate-with-a-test-config-goal).

## Pub/Sub subscriber goals

A replay that republishes Google Pub/Sub deliveries reports whether the subscriber kept up: its backlog and ack rate from Cloud Monitoring, and, where the subscriber's own calls were captured, how many republished messages it acked and how fast. Use **too high**, for example `pubsubUnackedCount` too high at `0` or `pubsubBacklogEnd` too high at `0`. See [Check that the subscriber kept up](../../guides/message-brokers/google-pubsub.md#check-that-the-subscriber-kept-up) for every metric name.

## Goals relative to a baseline report

A goal can compare the metric with another report instead of a fixed value, to catch a release that got slower than the one before it:

| Type | Fails when |
|---|---|
| `TOO_HIGH_VS_BASELINE` | The metric is higher than in the baseline report by more than `value` percent. |
| `TOO_LOW_VS_BASELINE` | The metric is lower than in the baseline report by more than `value` percent. |

```json
{ "metricName": "browserLcpP95", "type": "TOO_HIGH_VS_BASELINE", "value": 10, "action": "ALERT" }
```

`baselineReportId` names the report to compare with. Left empty, the baseline is the previous release:

- In Speedscale cloud, the most recent earlier report of the same snapshot and test config that measured the metric. When the report records the image of the system under test, reports of a different image come first, so a rerun of a release is compared with the release before it. Reports of the same image are used only when no other report measured the metric, so a tag that every build shares, such as `latest`, still finds the previous report.
- In proxymock, the workspace's most recent earlier run of the same test config that measured the metric.
- In a cluster replay started from proxymock without Speedscale cloud (`proxymock cluster replay start`, the `cluster` MCP tool or proxymock web), the most recent earlier cluster replay of the same test config in the same kubeconfig context that finished `PASSED` or `MISSED_GOALS` and measured the metric. The cluster keeps no report history, so proxymock keeps each finished report it reads in the workspace, as `proxymock/reports/<report id>.json`, and sends the previous one to the cluster with the next replay. Keep that directory between runs, in CI too, or the next replay has no baseline. `baselineReportId` names a report in that directory. The cluster needs Speedscale v2.5.1601 or later: an older operator treats a baseline goal as a fixed limit, so proxymock refuses to start a replay with one there.

The baseline's value is read with the same location, method and labels as the goal. The goal's expected value shows the limit it computed, such as `<= 1,100 (baseline 1,000 +10%)`. On browser vitals a change smaller than 50 ms (0.05 for CLS) never fails the goal, so a baseline near 0, such as TBT on a page with no long tasks, does not fail on a small blip: the expected value then reads `<= 50 (baseline 0 +50)`. With no baseline, the goal passes and reads `no baseline report`, so the first release measured becomes the baseline of the next.

These types work on any report metric, such as `latencyP95` or `browserInpP95`. They are not available as [load plan](./endpoint-load-plans.md) goals.
