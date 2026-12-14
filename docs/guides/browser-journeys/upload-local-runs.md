---
title: Upload a local run to Speedscale
description: "Send a browser journey replay that ran on your machine or in CI to Speedscale cloud with proxymock replay --upload, and read its journeys, history and goals in a report your team can open."
sidebar_position: 3
---

# Upload a local run to Speedscale

A journey replay on your machine or in CI keeps its results in the run directory. Add `--upload` and proxymock also sends the run to Speedscale cloud as a report. Its **Browser Journeys** tab shows each journey's steps, screenshots, web vitals and goals, like a replay that ran in a cluster. Your team can open it from a link, and the journeys' history builds up run after run.

```bash
proxymock replay --in proxymock/recorded-shop --test-config recorded-shop-isolation --upload
```

The last lines print the report:

```text
Report 8e60ad9a-… (Passed), uploaded from this run: the Browser Journeys tab shows it
https://app.speedscale.com/reports/8e60ad9a-…#tab-browser-journeys
```

## Before you start

- A browser journey replay: `--browser <dir>`, or a test config that runs the recording's journeys, such as the one [Test a frontend in isolation](./isolation-test.md) writes. `--upload` refuses any other replay before it starts.
- proxymock initialized with a Speedscale API key (`proxymock init`). The upload uses that key. Nothing contacts Speedscale until the replay has finished, and a replay without `--upload` never does.
- A run directory. `--upload` cannot be combined with `--no-out`.

## What is uploaded

| Uploaded | Stays on your machine |
|---|---|
| The journey results: each journey's outcome, steps, errors and attempts | Playwright traces and videos, unless you pass `--upload-traces` |
| Screenshots and image comparisons | The replayed requests and responses |
| The run's goals and browser aggregates (pass rate, web vitals, mock misses) | Sign-in from the test config: storage state, roles, tokens and environment values |
| The recording, once, as the report's snapshot | Local paths and the browser proxy address |

Traces hold every request the page made, headers and cookies included, and a video can show anything on screen. Speedscale's data loss prevention never sees either, so they stay local unless you ask for them:

```bash
proxymock replay --in proxymock/recorded-shop --test-config recorded-shop-isolation --upload --upload-traces
```

## One snapshot per recording

A report belongs to a snapshot. The first upload pushes the recording, with its journeys, as a snapshot, and writes its id to `.metadata/cloud-snapshot.json` inside the recording. Every later upload of that recording reports against the same snapshot, so the Journeys tab's history and trends cover all of its runs and your snapshot list does not grow by one per run.

- An unchanged recording reuses the snapshot.
- A changed recording is pushed again over the same snapshot.
- A snapshot deleted in Speedscale is pushed again under a new id.
- Each Speedscale tenant, and each environment, gets its own snapshot, recorded side by side in the same file.

Commit `.metadata/cloud-snapshot.json` with the recording so CI runs reuse the snapshot your machine created.

## Upload a run you already have

`proxymock cloud push run` uploads a run directory after the fact, for example when an upload failed or you decide to share a run later:

```bash
proxymock cloud push run proxymock/results/replayed-20261208-091500
```

| Flag | What it does |
|---|---|
| `--snapshot-id <id>` | Report against this existing snapshot instead of the recording's |
| `--name <name>` | Name the snapshot if one is pushed for the recording; default `<recording> (proxymock)` |
| `--include-traces` | Upload Playwright traces and videos too |

The run directory must come from a `proxymock replay` new enough to write `replay-run.json` beside its results.

## In CI

Add `--upload` to the replay in your pipeline. On GitLab CI and GitHub Actions the report is tagged with the job's URL, commit and branch, and its build tag is the short commit, so you can find the run that produced it:

```bash
proxymock replay --in proxymock/recorded-shop --test-config recorded-shop-isolation \
  --test-against http://localhost:4173 --upload
```

A replay that passed but could not upload exits `5`, so a pipeline can tell a broken upload from a failed test. A replay that failed keeps its own exit code. Either way the run stays on disk, and the error prints the `proxymock cloud push run` command that uploads it later.

## Read the report

The report opens on the Browser Journeys tab. See [Read the results](./read-results.md) for what it shows. A notice above the tabs says the report was uploaded from a local run, with a link to the CI job when there was one.

Only the journeys left your machine, so some of the report is empty by design:

- The Overview's Requests chart, **Mocked Responses** and **Accuracy** have no replayed traffic to show.
- The report cannot be analyzed again: **Re-Analyze** and **Modify and Reanalyze Config** are not offered.

Use [proxymock web](../../proxymock/guides/web-report.md) on the run directory for the requests, or run the journeys [in a cluster](./run-in-cluster.md) for a report with every view.

## From a coding agent

The proxymock MCP server's `replay_traffic` tool takes `upload` and `upload-traces`, which add the matching flags. The process logs end with the report's URL. They appear in the [MCP tools reference](../../proxymock/how-it-works/mcp-tools.md) once it is generated from a proxymock release that has them.
