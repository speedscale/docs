---
title: Read a Replay Report in proxymock web
description: "See a local replay's readiness grade, mock accuracy by host, output comparisons, LLM metrics, journey files and web vitals in proxymock web, and browse Kafka consumer-group health and an endpoint inventory for any run or recording."
sidebar_position: 14.5
---

# Read a Replay Report in proxymock web

proxymock web shows a finished replay the way the Speedscale dashboard shows a cloud report. Every view reads the run's own folder in your workspace, so a run replayed in CI and opened later reads the same as one you started from the **Replay** page.

The report appears in two places: under the results of a run you start from the **Replay** page, and on the **Requests** page when you pick a replay run and switch to **Report**. A recording has no report, so its **Report** view shows only the traffic sections.

## What the report shows

Each section appears only when the run produced its data.

| Section | What it shows |
|---|---|
| **Readiness** | The verdict, the score and a letter per family, graded as a Speedscale cloud report is. Runtime health, Trend and Coverage need a cluster or a cloud history, so a local replay leaves them n/a. |
| **Mock accuracy by host** | For each dependency the app called, how many calls the mock server matched, could not match or passed through, and the accuracy. A host listed in the test config's `httpOutput` `mockRequired` setting shows whether every call to it was mocked. |
| **Output comparisons** | What the app sent to its dependencies, compared with the recording: outbound HTTP calls, the Kafka records and offset commits it produced, and its SQL statement results. A comparison the test config asks for but the run could not make says why. |
| **LLM streaming** | Time to first token, request latency, inter-token latency and tokens per second, each beside the recorded value. A change of 10% or more in the wrong direction is highlighted. |
| **LLM answer quality** | The share of tool calls that matched, answers that diverged and answers that failed, whether a goal on each was met, and the requests whose answers did not match, with the reason. |

Readiness and the goals need a test config. On the command line, pass `--test-config`. On the **Replay** page, pick a test config.

## Give the replay its mock server's output

Mock accuracy by host, the outbound HTTP comparison, the Kafka comparison and the Mock fidelity, Data layer and Resilience readiness families read what the mock server recorded while it served the replay.

On the command line, pass the folder `proxymock mock` wrote with `--mocks-out`:

```shell
proxymock replay \
  --in ./proxymock/recorded-example \
  --test-against http://localhost:8080 \
  --test-config regression \
  --mocks-out ./proxymock/mocked-example
```

A run started from the **Replay** page uses the mock server run that overlapped it, so keep `proxymock mock` running while the replay runs.

## Files a replay keeps

The report reads these files from the replay's output folder. They have the names a Speedscale cloud report gives the same data.

| File | What it holds |
|---|---|
| `replay-verdict.json` | The verdict, the goals and the readiness grade |
| `replay-aggregates.json` | The run's measurements: the replay's own, and the mock server's per host |
| `llm-eval.json` | The score of each LLM answer |
| `http-output-diff.json`, `kafka-diff.json`, `sql-diff.json` | The output comparisons the run made |
| `browser-journey-results.json` and `browser-artifacts/` | Browser journey results and the files Playwright kept |

A run made by an older proxymock has only some of these files, so its report shows fewer sections.

## Browser journeys

Pick a run that ran journeys on the **Requests** page and switch to **Journeys**. Each journey shows the web vitals of its last page: Largest Contentful Paint, Interaction to Next Paint, time to interactive, Total Blocking Time, First Contentful Paint, Time to First Byte and Cumulative Layout Shift. Above the journeys, the p95 of each vital across the run appears. [Web vitals](/guides/browser-journeys/read-results.md#web-vitals) defines each.

**Compare** on the Report view with an earlier run that ran journeys adds a **Web vitals** section: the p95 of each vital in both runs and each journey's vitals side by side, the largest slowdown first. A goal of type `TOO_HIGH_VS_BASELINE` in the test config compares with the workspace's previous run of that config on its own; see [Compare with the previous release](/guides/browser-journeys/read-results.md#compare-with-the-previous-release).

A journey also lists the files Playwright kept for it. Screenshots and video play in the page, and every file can be downloaded. To open a trace, download it and run `npx playwright show-trace trace.zip`. For a failed screenshot comparison, **Accept as baseline** on the image marked actual writes it over the baseline in your journeys folder; see [Review changed screenshots](/guides/browser-journeys/playwright-config.md#review-changed-screenshots).

## Kafka consumer groups

Pick a run or recording with Kafka traffic on the **Requests** page and switch to **Kafka**. The view shows the same report as `proxymock kafka-report` and a snapshot's Kafka view in the dashboard:

- findings, such as consumer lag, a stuck partition or a reset offset
- each consumer group's members and their timeouts
- rebalances, what started them and how long they took
- the partitions each group fetched and committed, with lag
- how often each client polled, including empty polls and heartbeats

The **Kafka** button appears only for traffic with Kafka requests.

## Endpoints

Switch to **Endpoints** on the **Requests** page for any run or recording. **Services** lists each host the traffic reached, in each direction, with its endpoint count, requests, errors and slowest p95 and p99. **Endpoints** lists every endpoint with its latencies, rate, count and errors, busiest first. Identifier segments of each URL are templated, as in a Speedscale cloud snapshot's endpoint list.
