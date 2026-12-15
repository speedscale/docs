---
title: Mocks and real APIs
description: "How a browser journey replay answers the frontend's API calls: from the recording through a responder or proxymock mock, or from the real APIs with each answer compared with the recording. Covers the hit, miss, passthrough and observed verdicts, how each call is scored, and the response headers that carry the verdict."
sidebar_position: 5
---

# Mocks and real APIs

A journey's browser sends its traffic through a proxy that decides how each of the frontend's API calls is answered. In a cluster that proxy is a responder in the generator pod. On your machine it is `proxymock mock`, named with `--browser-proxy`.

In a cluster, the responder handles the calls to hosts the recording has traffic for. Calls to any other host, such as a CDN or a third-party script, go straight to that host and are not scored. `proxymock mock` handles every call, so on your machine a call to a host the recording does not have is a passthrough.

The frontend's own pages and scripts load straight from the frontend. Its API calls to its own origin, such as `/api` served by a dev server or by the same host, are sent to the proxy like any other API call, so a frontend that proxies its API through its own server is mocked too. Streams such as server-sent events are the exception: they go to the frontend directly.

## Recordings of the backend

A recording of the browser, or of the frontend's server, holds the frontend's API calls as outbound calls, which the proxy answers as they are. A recording of the backend holds the same calls inbound, as the API received them. That is the case for a snapshot of an API gateway recorded by its Speedscale sidecar in a cluster, with the browser's calls captured as the gateway's inbound traffic.

The proxy answers those inbound calls too, as outbound calls to the host they were sent to, such as `gateway:8080`. The replay's frontend must call that same host. A call to the frontend's own origin is left out, whether it is the origin the journeys replay against or the one the recording saw (`generator.browser.isolation.recordedBaseUrl`), and so are `OPTIONS` preflights, which the proxy answers itself.

This happens with a responder in the generator pod, from `proxymock cluster replay start --browser`, a cloud replay, or the dashboard. On your machine it happens when an [isolation test config](./isolation-test.md) has `proxymock replay` start its own mock server. A `proxymock mock` you start yourself and name with `--browser-proxy` answers only outbound calls.

## Mocks on

When you replay a checkout with mocks on, the browser still runs the frontend code that renders the cart and sends the order request. The proxy answers that request from a matching recording. This gives the new frontend build a repeatable input and lets the test check whether the confirmation still renders. [Service mocking](../mocking/mocks.md)

With mocks on, the default, the proxy looks each call up in the recording the same way [service mocking](../mocking/mocks.md) does, and answers it one of three ways:

| Verdict | When | What the browser gets |
|---|---|---|
| Hit | The recording has a matching call. | The recorded response. |
| Miss | The recording has the host but no matching call. | A 404. |
| Passthrough | No matching call, and the proxy passes unmatched calls through. | The real host's response. |

`proxymock mock` passes unmatched calls through unless you start it with `--no-passthrough`. A responder in a cluster answers them with a 404 unless the test config turns on the responder's passthrough mode.

The report names each miss and passthrough under the step that made it, as a call the recording could not answer. Record those calls, or find out why the frontend made a call the recording does not have.

Browsers apply rules to API responses before JavaScript can use them. An origin is the combination of scheme, host, and port, so a shop on port 3000 and an API on port 8081 have different origins even on the same machine. The proxy handles several details that let recorded responses work in that browser. [Same-origin policy on MDN](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)

- **CORS preflights.** Cross-Origin Resource Sharing (CORS) lets an API tell the browser which origins may read its responses. For some requests, such as a cross-origin call with an authorization header, the browser checks permission with an `OPTIONS` request before it sends the API call. The proxy can answer that preflight for a mocked host when the recording only contains the API call. [CORS on MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- **The page's origin.** A recorded `Access-Control-Allow-Origin` names the origin the recording was made from. When the replay's frontend runs on another origin, the proxy answers with the requesting origin instead, so a journey recorded on a laptop replays against a cluster.
- **Conditional requests.** A browser with a cached response can ask if it is still current. When `If-None-Match` or `If-Modified-Since` matches the recorded validator, the proxy sends `304 Not Modified` and the browser can reuse its cached body. [HTTP conditional requests on MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests)
- **Error responses.** A miss or a failed passthrough still carries CORS headers, so the browser reports the status instead of an opaque network error.

## Compare the real APIs with the recording

Observation helps when a UI failure could come from either side of the API boundary. If the mocked run displays a list correctly but the live run shows blank labels, compare the live response with the recording. A renamed field in the matched response gives you a concrete API change to investigate. [Try the backend change in the lab](./local-to-cloud.md#catch-a-backend-change)

With mocks off, the proxy sends every call to the real API and also looks it up in the recording. When the recording has a matching call, the call is **observed**: the browser gets the real response, and the report compares it with the recorded one.

Turn mocks off with:

- `--no-mocks` on `proxymock cluster replay start --browser`.
- The **Answer the frontend's API calls from the recording** switch, turned off, in the dashboard's replay launcher.
- `--observe-real-apis` on `proxymock mock` when you run journeys on your machine.
- `"responderProxy": true` and `"observeRealApis": true` in the [test config](../../reference/configuration/browser.md).

The proxy compares the status code and the response body, the same checks as the [status code](../../reference/configuration/assertions/httpstatuscode.md) and [response body](../../reference/configuration/assertions/httpresponsebody.md) assertions. Calls that differ are named on the step that made them, with what differed, such as `GET https://api.example.com/items (Body JSON)`. Fields that change on every call, such as timestamps and request IDs, show up as differences.

![A failed journey whose calls went to the real APIs: under its click step, the Journeys tab names GET http://api.demo.test/items as answered differently from the recording by the real API (Body JSON), and a box below the steps names GET http://api.demo.test/session (Status Code), a call no step claims](./images/report-changed-calls.png)

In a Speedscale cloud report, the analyzer also scores each observed call (see [How each call is scored](#how-each-call-is-scored)). It uses the test config's assertions when the config sets any, so you can ignore those changing fields there, and status code and response body otherwise. A cloud-free cluster replay does not score observed calls; run it with `--snapshot-source cloud` to get them scored.

## How each call is scored

Read the Playwright result and the API result together. A test can pass its heading assertion while a background request misses its mock. A journey can also fail because a button disappeared while every recorded call matched. The two outcomes tell you where to look. [Read the results](./read-results.md)

Each browser call the proxy answered becomes a **Browser Call** assertion in the report, counted in the replay's success rate like any other assertion:

| Verdict | Assertion |
|---|---|
| Hit | Passes. |
| Miss | Fails: the recording could not answer the call. |
| Passthrough | Fails: the call reached the real host instead of the recording. |
| Observed | Passes when the real response matches the recording, and fails naming what differed. |

Calls the proxy did not answer, such as calls to hosts the recording has no traffic for, are not scored. A journey's own pass or fail is Playwright's, from the journey's assertions, whatever its calls scored.

![A Browser Call assertion failure in the report's Errors view](./images/browser-call-assertion.png)

To make API comparison failures fail a cloud replay, configure an **Assertions - Success Percent** goal of **is less than 100**. A journey pass rate goal alone checks Playwright results. For mocked runs, a `browserMockMissCount` goal of **is greater than 0** also checks that the recording covered the journey's calls. [Set browser test goals](./set-goals.md) shows both choices.

## Response headers

The proxy marks each response it handles, so the browser's own capture, and you in the trace viewer's network tab, can see how a call was answered:

| Header | Meaning |
|---|---|
| `X-Speedscale-Cache-Miss` | `true` for a miss or passthrough, `false` for a hit or an observed call. |
| `X-Speedscale-Cache-Passthrough` | `true` when the real host answered. |
| `X-Speedscale-Ref-UUID` | The recorded call that matched, for a hit or an observed call. |
| `X-Speedscale-Observed-Diff` | For an observed call whose real response differs from the recording, what differed. |
