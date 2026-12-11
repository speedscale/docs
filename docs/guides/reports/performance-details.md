---
description: "Explore the Performance Details page to analyze Speedscale metrics, including latency, throughput, and error rates, for optimizing your API performance."
sidebar_position: 2
---

# Performance Details

The performance dashboard provides useful metrics around SRE golden signals.

## Performance Dashboard <a href="#performance-dashboard" id="performance-dashboard"></a>

The performance view gives you information at a glance about how your code is performing in comparison to the [SRE Golden Signals](https://speedscale.com/2021/02/22/feature-spotlight-golden-signals/):

* **Latency** measured using both average, 95th and 99th percentile
* **Throughput** measured as traffic over time
  * RPS: requests per second
  * RPM: requests per minute
* **Saturation** measured by looking at CPU and Memory from the environment
* **Errors** there is an entire dashboard devoted to this information

![The Performance tab of a load test report, with latency percentiles, throughput, virtual users and CPU and memory](./report.png)

## Latency Summary

The bottom of the report performance tab shows a summary of latency by
endpoint, aggregated metrics which apply to only a single endpoint. An endpoint
is a more generalized view of a URL without the host, port, query parameters,
etc.  Use this information to identify slow API calls and set
[goals](/reference/configuration/goals.md) to fail the report when an
endpoint falls outside service level objectives.

![The Latency Summary by Endpoint table, with average, P50, P95 and P99 latency, RPS, count and errors for each endpoint](./latency-summary.png)

## Compare with another report

**Compare with...** on the Performance tab lets you pick another report and adds the baseline's latency next to this report's in the latency table. Below it, **Analysis comparison** compares the two reports the way proxymock web compares two runs, with every change shown as this report minus the baseline:

- The performance, reliability and security scores and headline stats of each report.
- **Budgets**: which latency and error budgets were fixed or regressed.
- **Slow request outliers**: requests that are slow here but were not among the baseline's slowest, and the reverse. Two replays of the same snapshot pair each request with its counterpart.
- **Status, baseline vs this report**: the response status breakdown of each.
- **Error clusters** and **Security findings**: new, persistent and resolved.
- **Web vitals**: for two replays that ran [browser journeys](../browser-journeys/index.md), the p95 of each vital in both reports and each journey's vitals side by side, the journey with the largest slowdown first. A change is marked worse or better when it is more than 10% and more than 50 ms (0.05 for CLS). See [Compare with the previous release](../browser-journeys/read-results.md#compare-with-the-previous-release).

Reports analyzed before the analysis was stored cannot be compared and say so, though their web vitals still are. A replay that ran only browser journeys has no request analysis to compare, so it shows the web vitals alone. To compare their SQL, use [Compare SQL with...](../databases/sql-statements.md#compare-the-sql-of-two-recordings).

