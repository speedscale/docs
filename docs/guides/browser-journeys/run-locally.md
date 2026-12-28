---
title: Run journeys on your machine
description: "Run Playwright journeys with proxymock replay --browser against a local frontend, answer its API calls from a recording with proxymock mock or send them to the real APIs, and read the results in the terminal and proxymock web."
sidebar_position: 2
---

# Run journeys on your machine

`proxymock replay --browser` runs a folder of journeys in a headless browser against a frontend on your machine. Run it next to `proxymock mock` and the frontend's API calls are answered from a recording, so you can work on the frontend with no API tier running.

## Before you start

Playwright has two pieces to install. `@playwright/test` runs the specs and assertions. The Chromium, Firefox, or WebKit binaries render the frontend. Install the browsers with your project's Playwright version so the runner can find the binaries it expects. [Playwright browser installation](https://playwright.dev/docs/browsers)

- [proxymock](../../proxymock/getting-started/quickstart/quickstart-cli.md) installed.
- `node` on your `PATH`.
- `@playwright/test` and Chromium installed in the journeys folder or a folder above it:

```bash
npm install -D @playwright/test
npx playwright install chromium
```

Install `firefox` and `webkit` the same way when your Playwright config or the run uses them.

Set `SPEEDSCALE_PLAYWRIGHT_DIR` to a directory that has them to use an install somewhere else. The journeys' own install wins when both exist.

## Replay with the API calls answered from a recording

Start a mock server on the recording that holds the frontend's API calls. A recording made with `proxymock record --browser` has them; see [Record a journey](./write-journeys.md#record-a-journey).

```bash
proxymock mock --in <recording>
```

In another terminal, run the journeys against the frontend, with the browser's traffic sent through the mock server's proxy port:

```bash
proxymock replay --in <recording> --browser ./journeys \
  --test-against http://localhost:3000 \
  --browser-proxy http://localhost:4140
```

`--test-against` is the frontend's base URL. The mock server answers each call it has a recording for and, by default, passes every other call through to the real host. Each call the recording could not answer is named under its journey, so you can see what to record next. Start the mock server with `--no-passthrough` to answer those calls with a 404 instead, and keep the run off the real APIs entirely.

When the proxy intercepts HTTPS calls, add `--browser-ignore-https-errors` so the browser accepts the mock server's certificate.

## Replay against the real APIs

To check that the real APIs still answer the way the recording says, have the mock server send every call to the real API and name the recorded call it matched:

```bash
proxymock mock --in <recording> --observe-real-apis
```

Run `proxymock replay --browser` against it as above. Each journey then lists the calls whose real response differs from the recording, with what differed, such as the status code or the JSON body. See [Mocks and real APIs](./mocks-and-real-apis.md#compare-the-real-apis-with-the-recording).

Leave out `--browser-proxy` to run the journeys with no proxy at all. The browser then calls whatever the frontend calls, and nothing is compared.

## Read the results

proxymock prints each journey as it finishes, then a summary:

```text
  ✗ shopper loads the item list (shop.spec.ts:3) 5.155s
      Error: expect(locator).toHaveText(expected) failed
      answered differently from the recording: GET http://api.demo.test/items (Body JSON)
  ✓ shopper sees a checkout button (checkout.spec.ts:3) 2.104s

Browser journeys: 1 passed, 1 failed, 0 skipped
Web vitals (p95 across journeys): LCP 412ms, INP 48ms, TTI 430ms, TBT 0ms, FCP 388ms, TTFB 21ms, CLS 0
Traces, screenshots and videos Playwright kept: /var/folders/.../speedscale-browser/<run>/test-results
```

When the journeys run in more than one project, such as two browsers, each line starts with the project, as in `[firefox] shopper sees a checkout button`. A journey that passed only on a retry is marked `~` and counted as flaky; see [Retries and flaky journeys](./playwright-config.md#retries-and-flaky-journeys).

`proxymock replay` exits with status 1 when any journey fails, so it can gate a CI job as it is.

Open a failed journey's trace with Playwright's trace viewer:

```bash
npx playwright show-trace <test-results>/<journey>/trace.zip
```

The run also writes `browser-journey-results.json` into the replay's output folder, with the files Playwright kept under `browser-artifacts/`. A failed screenshot comparison is listed in `screenshot-review.json` to accept or reject; see [Review changed screenshots](./playwright-config.md#review-changed-screenshots). In proxymock web (`proxymock web`), pick the run on the **Requests** page and switch to **Journeys** to see each journey's steps, the calls each step made, the calls the recording could not answer and the calls the real API answered differently. Each journey also shows its web vitals and the files Playwright kept: screenshots and video play in the page, and a trace downloads to open with `npx playwright show-trace`. See [Read a Replay Report in proxymock web](/proxymock/guides/web-report.md#browser-journeys). The **Journeys** view appears only for runs that ran journeys.

![proxymock web's Journeys view for a run with two failed journeys: "shopper sees a checkout button" fails on an expect step with the error, locator and call log, and Playwright kept a screenshot, error context and trace for it](./images/proxymock-web-journeys.png)

## Compare runs

Each run's results stay in its output folder, so proxymock can show how every journey did across recent runs:

```bash
proxymock journeys history
```

```text
4 run(s), oldest first in each strip

JOURNEY                                      RUNS  PASS  FLAKE RATE  P50    P95    RECENT
[webkit] shopper checks out (pay.spec.ts)    4     75%   75%         640ms  910ms  ✓✗~✓    flaky
[chromium] shopper checks out (pay.spec.ts)  4     100%  0%          520ms  560ms  ✓✓✓✓

[webkit] shopper checks out last failed in results/replayed-2: Error: expect(locator).toBeVisible() failed

1 flaky journey(s) are not quarantined. To keep one from failing replays while it is fixed:
  proxymock journeys quarantine add 'shopper checks out' --file pay.spec.ts --project webkit --reason 'flake rate 75% over 4 runs'
```

The journeys that pass least often come first. A journey is one test in one Playwright project, so the same test in two browsers is two rows. `~` marks a run where the journey passed only on a retry. `--limit` picks how many recent runs to include (20 by default, at most 50), `--dir` reads other output folders, and `--json` writes the history as JSON. proxymock web's **Journeys** view shows the same recent runs as a strip beside each journey, and the MCP `browser_journeys` tool's `history` action gives it to a coding agent. With `--json`, each run of a journey also carries its web vitals.

To see how fast each page rendered compared with an earlier run, open the later run's **Report** view in proxymock web and **Compare** it with the earlier one: its **Web vitals** section puts each journey's LCP, INP, TTI and the rest side by side. To fail a run that got slower than the previous one, give the test config a [goal relative to a baseline](./read-results.md#compare-with-the-previous-release).

The flake rate counts the runs a journey passed only on a retry, plus the times it went from passing to failing or back between runs. A journey is marked **flaky** when it passed on a retry in any run, or flipped at least twice: it broke and recovered with nothing changed for it. A journey that broke once and stayed broken flipped once, which is a regression, not a flake.

## Quarantine flaky journeys

A quarantined journey still runs in every replay and is reported, marked quarantined, but it cannot fail the replay, its goals or CI. Quarantine a journey you cannot fix right away, so it stops blocking everyone while it is fixed:

```bash
proxymock journeys quarantine add "shopper checks out" --file pay.spec.ts --project webkit --reason "TICKET-123 payment iframe times out" --ttl 336h
```

The title is the journey's title as `proxymock journeys history` shows it, with `describe` blocks joined by ` > `. `--file` is the spec file relative to the journeys directory. Leave out `--project` to quarantine the journey in every project. `--ttl` ends the quarantine by itself, and without it the quarantine lasts until you release it.

Quarantines live in the workspace's `proxymock/browser-quarantine.json`. Commit the file next to your journeys, so everyone, CI included, runs with the same list. Every `proxymock replay --browser` in the workspace reads it, as do `proxymock cluster replay start --browser` and `proxymock cloud replay --browser`.

```text
  Q shopper checks out (pay.spec.ts:3) 1.2s quarantined, cannot fail the replay (TICKET-123 payment iframe times out)

Browser journeys: 4 passed, 0 failed, 0 skipped, 1 quarantined (1 would have failed)
```

A quarantined journey is counted in neither the passed nor the failed journeys, nor in `browserJourneyPassPct`. The replay summary and its pull request comment list the quarantined journeys that failed, with their errors, so the quarantine never hides what is broken. In the JUnit report they are skipped cases whose message carries the error.

To check whether a quarantined journey is fixed, run the replay with `--browser-no-quarantine`, which lets every journey fail it. Then release the quarantine:

```bash
proxymock journeys quarantine release "shopper checks out"
```

`proxymock journeys quarantine list` shows the quarantines in effect, with who added each and when it ends. proxymock web's **Journeys** view has **Quarantine** and **Release quarantine** buttons on each journey, and the MCP `browser_journeys` tool's `quarantine` action manages the same file for a coding agent.

## Flags

| Flag | Default | What it does |
|---|---|---|
| `--browser <dir>` | none | Run the journeys in this folder instead of replaying recorded requests. |
| `--test-against <url>` | none | The frontend's base URL, which relative URLs in the journeys resolve against. |
| `--browser-proxy <url>` | none | Send the browser's traffic through this HTTP proxy, normally `proxymock mock` at `http://localhost:4140`. |
| `--browser-workers <n>` | the config's `workers`, else `1` | Run this many journeys at once, each in its own browser context. |
| `--browser-ignore-https-errors` | off | Accept any TLS certificate, needed when the proxy intercepts HTTPS. |
| `--browser-block <glob>` | none | Abort requests matching this URL glob in the browser, for analytics and chat scripts. Repeatable. |
| `--browser-update-snapshots <mode>` | none | Write the screenshot and ARIA baselines the run produced into the journeys folder: `missing`, `changed` or `all`. |
| `--browser-affected` | off | Run only the journeys your code changes can affect. See [Run only the journeys a change can affect](./affected-journeys.md). |
| `--upload` | off | After the run, upload it to Speedscale cloud as a report whose Browser Journeys tab shows it. See [Upload a local run to Speedscale](./upload-local-runs.md). |
| `--upload-traces` | off | With `--upload`, upload Playwright traces and videos too. They are not scrubbed. |

The flags that choose browsers, devices, retries, video, a shard and emulation settings are in [Run settings](./playwright-config.md#run-settings). They override the journeys' own Playwright config for the run.

Pass `--test-config` to apply a test config's other browser settings, such as a [storage state](./write-journeys.md#start-signed-in), and its goals. [Set browser test goals](./set-goals.md#set-the-same-goals-in-proxymock) shows the editor and a complete config for journey pass rate, execution count, mock coverage and web vitals. The flags above override the matching config settings.
