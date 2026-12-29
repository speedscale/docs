---
title: Test a frontend in isolation
description: "Turn Playwright journeys into an isolation test of a frontend: the real frontend runs, every backend call is answered from one recording, and the test replays on a laptop, in CI or in Kubernetes with no backend connected. Covers proxymock journeys record, the pinned clock and random seed, failing closed, and replaying the recording as a snapshot."
sidebar_position: 6
---

# Test a frontend in isolation

An isolation test drives your real frontend with Playwright while every call the browser makes beyond the frontend's own pages is answered from a recording. Nothing behind the frontend needs to be running, and nothing the test does can reach it. The finished test is one recording that carries the API calls and the journeys, plus a test config that says how to run them, so the same test replays on a laptop, in CI, in a Kubernetes cluster, or from a Speedscale snapshot.

## Before you start

- [proxymock installed](../../proxymock/getting-started/installation.md).
- Node.js with `@playwright/test` and Chromium installed in or above your journeys folder (`npx playwright install chromium`).
- A folder of Playwright journeys that pass against your app. [Write journeys](./write-journeys.md) explains how to port an existing suite or write a first set.
- Your frontend and a backend you can safely test against, such as a local stack or staging, both running. The recording run sends real calls to that backend.

## Record the test

```bash
proxymock journeys record --browser e2e/journeys --url http://localhost:5173 --out proxymock/recorded-shop
```

The command:

1. Runs the journeys once against the live frontend and backend, with the browser sent through a recorder. The browser's clock starts at the time the run starts and its randomness is seeded. Each journey waits for the calls its last steps started, so a detail page's calls are recorded too. A journey that fails here stops the command, because a recording of a failing run would fail forever.
2. Keeps only the API calls in `proxymock/recorded-shop`. The frontend's own pages and scripts are left out, since every replay loads them from the frontend you test.
3. Copies the journeys to `proxymock/recorded-shop/journeys`.
4. Writes the workspace test config `recorded-shop-isolation` with [isolation](../../reference/configuration/browser.md#isolation) on and two goals: `browserJourneyPassPct` at 100 and `browserMockMissCount` at 0.
5. Replays the recording as the isolation test, with a mock server that passes nothing through, and fails if any journey fails or any call was not answered from the recording.

```text
Recorded 14 API calls into proxymock/recorded-shop, with the journeys in proxymock/recorded-shop/journeys
Wrote the test config recorded-shop-isolation (proxymock/testconfigs/recorded-shop-isolation.json)

Replaying it as an isolation test, with only the frontend reachable
  ✓ shopper loads the item list (items.spec.ts:3) 272ms
 PASS browserJourneyPassPct >= 100 - observed 100
 PASS browserMockMissCount <= 0 - observed 0

The isolation test passes. Run it again with:
  proxymock replay --in proxymock/recorded-shop --test-config recorded-shop-isolation
```

When your journeys sign in, pass the test config that holds their sign-in with `--from`. Its storage state, roles, tokens and variables are used for the recording run and copied into the new test config.

When your journeys [check AI answers](./check-ai-answers.md), name the model that judges them with `--browser-answer-model`, here and in every replay of the test on your machine. Without it the journeys fail, and nothing is recorded.

> **Coding agent prompt**
>
> Use the browser-isolation-test skill to build an isolation test of this frontend from its Playwright journeys, record it against our local backend, and show me it passes with the backend stopped.

## Why the test repeats

A replay passes only when every call the frontend makes is one the recording has. Three things a frontend does would change its calls from run to run, and the isolation test config pins each one in every browser context before the page loads:

- **Time.** `Date.now()` and `new Date()` start at the recorded time when each journey starts and run on from there, so a "last 15 minutes" query asks for nearly the window the recording answered. The mock counts times within 5 minutes of the recorded ones as equal, so the few seconds a replay runs faster or slower never cause a miss. `--clock-fixed` stops the clock at the recorded time instead, for an app whose requests must carry identical times; most apps need a running clock, since debounce and scheduling code stalls on one that never moves.
- **Randomness.** `Math.random()`, `crypto.randomUUID()` and `crypto.getRandomValues()` return the same sequence on every page load, so request IDs the app makes match.
- **The frontend's address.** Calls the page makes to its own origin, such as `/api` behind a dev server, are recorded under the frontend's host. A replay against the frontend at another address, such as a cluster service, sends them as if to the recorded one.

A dev server's hot reload socket belongs to the frontend, so an isolated run lets it through: Vite's, Next.js's, the Angular CLI's and sockjs-node's are recognized. Name any other in `generator.browser.isolation.frontendSockets`, such as webpack-dev-server's default `/ws`, which is not assumed because apps use that path for their own sockets too.

Files the frontend serves and fetches itself, such as translations under `/locales/`, load from the frontend under test, not the recording, so a change to them shows up in the replay. `proxymock journeys record` finds them in its recording and writes them to `generator.browser.isolation.frontendPaths`. It names a path only when every recorded call under it is a GET for a file with an extension that the frontend answered with an `ETag` or `Last-Modified` header, as static file servers do. A call under a frontend path never reaches the mocks, so isolation cannot catch it; to keep an API path off the frontend, do not list it there. Add a path the recording did not show by hand.

The journeys' own code runs in Node and is not pinned. Keep their test data fixed: a spec that types a random name sends a request the recording never saw.

## What fails the test

With isolation on, a journey fails when any call it makes is not answered from the recording, even when its own assertions pass. The output names each call under the journey:

| Line | Meaning |
|---|---|
| `not in the recording: GET https://api.example.com/items?since=...` | The mock had no matching call, often a value that changed since the recording. |
| `(never reached the mocks)` | The call went straight to a host, such as one listed in `proxyBypass`. |
| `(an event stream, which a recording cannot answer)` | A same-origin server-sent events stream, refused so it cannot reach the real backend through the frontend. |
| `(a WebSocket, which a recording cannot answer)` | A same-origin WebSocket, refused for the same reason. |

Streams and WebSockets to another host go through the mocks like any other call.

## Measure how much of the API it covers

A handful of journeys covers only the API their screens call. `proxymock coverage` measures the recording against the API's contract, an OpenAPI spec, `.proto` or GraphQL schema:

```bash
proxymock coverage --spec proto/api.proto -I proto --in proxymock/recorded-shop
```

```text
Recording/schema coverage: 115 outbound HTTP pair(s), 115 matched
Covered: 44/357 operations, 44/360 statuses, 389/122391 fields
```

A browser's recording holds only the calls it made, outbound, so coverage counts those, gRPC-web included; `--direction` picks inbound or outbound when a recording has both. Many of a contract's operations are not the frontend's, such as admin or service-to-service APIs, so compare the covered operations with the ones the frontend's code calls.

To cover more, write a journey for each screen behind an operation the frontend calls but the recording lacks, with [`proxymock journeys create --live`](./explore-and-heal.md#write-one-against-the-live-backend), which keeps a journey only when it replays clean against the calls it made. Pass the test config's `blockPatterns` to it as `--block` patterns, so third-party beacons neither fail the write gate nor land in the recording. Then record all the journeys again with `--force`, so they share one recording and one clock, and measure again.

The same replays can scan every page the journeys show for accessibility problems at no cost in calls: set `generator.browser.accessibility.scan` to `true` in the isolation test config, and `failImpact` to fail on violations of at least that impact. See [Accessibility](../../reference/configuration/browser.md#accessibility).

<details className="llm-prompt">
<summary>Coding agent prompt to measure API coverage</summary>

```text
Find the contract for the API this frontend calls and run proxymock coverage against the isolation recording, using the contract's import paths if needed. Report the measured operation coverage and identify uncovered operations the frontend actually calls. If there is no contract, report that coverage is unmeasured. If we add journeys for those gaps, record the full suite together again and compare coverage and isolation replay results.
```

</details>

## Replay it anywhere

The recording and the test config are the whole test. Commit both, or keep them in Speedscale cloud when the recording holds data that must not be committed. Add `proxymock/` to your formatter and linter ignore files, such as `.prettierignore`, so a pre-commit hook leaves the recording as it was written.

| Where | Command |
|---|---|
| Your machine, against the recorded frontend | `proxymock replay --in proxymock/recorded-shop --test-config recorded-shop-isolation` |
| Your machine or CI, against another address | The same with `--test-against http://localhost:4173` |
| Your machine or CI, shared as a report | Either of the two rows above with `--upload`: the run's journeys, goals and history land in a Speedscale cloud report. See [Upload a local run to Speedscale](./upload-local-runs.md). |
| GitHub Actions or GitLab CI | `proxymock ci init gitlab --in proxymock/recorded-shop --browser proxymock/recorded-shop/journeys --app-command "npm run preview" --app-port 4173` (or `github`) writes the job with `test-config: recorded-shop-isolation` and `mock: false`. See [CI/CD](../../proxymock/guides/cicd.md). |
| A cluster, through your kubeconfig | `proxymock cluster replay start --in proxymock/recorded-shop --test-config recorded-shop-isolation --target http://shop-web.shop:80 -n shop --wait` |
| Speedscale cloud | `proxymock cloud push snapshot --in proxymock/recorded-shop` stores the journeys and the workspace test configs with the snapshot. Replay it from the dashboard's replay launcher with the **Browser journeys** start and the `recorded-shop-isolation` config, or with `proxymock cloud replay`. |

On your machine, `proxymock replay` starts its own mock server on the recording and passes nothing through, so no other process is needed beyond the frontend. In a cluster:

- The frontend must already run in the namespace, from its own image. Its configured API addresses do not matter: the browser's calls go to a responder beside it in the generator pod, which answers every host from the recording and refuses the rest.
- `--target` is the frontend's address inside the cluster, never `localhost`.
- The generator and responder need a Speedscale release with isolation support.

### Replay a snapshot of the backend

A recording of the backend works as the isolation recording too, such as a snapshot of the API gateway recorded by its sidecar while the journeys ran against a staging environment. It holds the browser's calls as the gateway's inbound traffic, and every replay above answers them as outbound calls to the host the browser sent them to, so no conversion step is needed. Run the frontend with its API address set to that recorded host, such as `http://gateway:8080`, and replay the pulled snapshot as it is:

```bash
proxymock cloud pull snapshot <snapshot-id>
proxymock replay --in proxymock/snapshot-<snapshot-id> --browser journeys \
  --test-against http://localhost:4173 --test-config staging-isolation
```

Set `generator.browser.isolation.recordedBaseUrl` to the frontend's address in the recording, such as `http://web:8080`, so calls to the frontend's own origin load from the frontend instead of the mocks. [Recordings of the backend](./mocks-and-real-apis.md#recordings-of-the-backend) explains which calls are answered.

<details className="llm-prompt">
<summary>Coding agent prompt to replay the isolation test</summary>

```text
Find the isolation recording and its generated test config. Start the frontend and stop the lab backend, then run proxymock replay with --in and --test-config pointing to those inputs. Report the exit code, browserJourneyPassPct, browserMockMissCount, and any missed calls. If I ask for CI, add the same replay to the existing CI provider and pass the frontend URL with --test-against. If I ask for Kubernetes or Speedscale Cloud, confirm the cluster, namespace, and frontend URL, then use the matching command in this section and report the replay verdict.
```

</details>

## Server-rendered frontends

A frontend built with Next.js, Remix or Nuxt also calls the backend from its own server. Record both in one recording by starting the frontend under a recorder and pointing the journeys at it:

```bash
proxymock record --out proxymock/recorded-app -- npm run start
proxymock journeys record --browser e2e/journeys --url http://localhost:3000 --out proxymock/recorded-app-browser \
  --recorder-url http://localhost:4140 --recorder-dir proxymock/recorded-app
```

On your machine, replay with the frontend started under `proxymock mock --in proxymock/recorded-app-browser --no-passthrough -- npm run start`, so its server's calls are answered from the same recording. A cluster replay cannot yet mock the frontend server's own calls.

<details className="llm-prompt">
<summary>Coding agent prompt for a server-rendered frontend</summary>

```text
In this frontend repository, identify the start command, Playwright journeys, and test backend. Follow the two recording commands in this section, starting the frontend under proxymock record and pointing proxymock journeys record at that recorder with --recorder-url and --recorder-dir. Verify that the combined recording includes the frontend server's dependency calls as well as the browser's calls. Stop the test backend and restart the frontend under proxymock mock with --no-passthrough. Run the isolation replay using its generated test config and report the journey result and missed calls.
```

</details>

## Sign-in

An identity provider's login (OIDC, SAML, PKCE) carries values that change on every run, so a recording of it never matches again. Sign in once against the live app, save the session as a storage state, and give it to the journeys in the test config you pass with `--from`. The app's own session checks are then recorded and answered like any other call, and the mocks never check a token. [Write journeys](./write-journeys.md) and the [browser configuration reference](../../reference/configuration/browser.md#storage-state) explain storage states, roles and tokens.

An app that signs in with a code or link it emails can be recorded as it is. Name the mailbox in the config you pass with `--from`, as in [Codes and links sent by email](./write-journeys.md#codes-and-links-sent-by-email). The recording run reads the real emails, and the new test config keeps what each journey read. Replays need no mail server and no mailbox password: each journey gets its recorded email again, with links moved to the frontend under test. The kept emails hold the codes and links of the recording run, so record with a test account.
