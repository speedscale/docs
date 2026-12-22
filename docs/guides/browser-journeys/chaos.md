---
title: Chaos rules in browser journeys
description: "Test how a frontend copes when its API misbehaves: chaos rules in the test config change chosen answers from the recording, such as a 503, a slow call, a corrupt body or a null field, and a header set in each Playwright spec scopes each rule to its own journey. The same test config runs with proxymock mock on your machine and with the responder in the generator pod in a cluster."
sidebar_label: Chaos rules
sidebar_position: 7
---

# Chaos rules in browser journeys

A journey replay answers the frontend's API calls from a recording. [Chaos rules](../../concepts/chaos.md) change chosen answers: a 503, a call that takes seconds longer, a body that will not parse, a field that comes back `null`. Each journey then checks what the page does about it, such as retrying, saying it is still working, or showing a readable error.

The [browser chaos lab](https://github.com/speedscale/mock-lab/tree/main/labs/browser-chaos) runs everything on this page: seven journeys, one test config, on your machine and in minikube.

## Where the rules go

Rules go under `chaos.rules` in a test config, the same `chaos.rules` that [Chaos Engineering](../../concepts/chaos.md#attaching-rules-to-a-run) describes. One file works in both places a journey runs.

On your machine, give the test config to the mock server that answers the browser's calls, then run the journeys through it:

```bash
proxymock mock --in <recording> --no-passthrough --test-config browser-chaos.json
```

```bash
proxymock replay --in <recording> --browser ./journeys \
  --test-against http://localhost:3000 --browser-proxy http://localhost:4140
```

In a cluster, pass the same file to the replay. The responder in the generator pod reads its `chaos.rules` and applies them to the frontend's calls:

```bash
proxymock cluster replay start --in <recording> --browser ./journeys \
  --target http://shop-frontend.web:80 --test-config browser-chaos.json --wait
```

The test config's other settings, such as its goals and [browser settings](../../reference/configuration/browser.md), apply to the cluster run as usual.

## Give each journey its own failure

A rule with no further scope applies to every journey in the replay. To give each journey its own failure, have the journey name its scenario in a header, and scope each rule to that header. Playwright's `extraHTTPHeaders` makes the browser send the header on every request, so the frontend code does not change:

```ts
import { test, expect } from '@playwright/test';

// Chaos rule "items-down": every attempt at GET /items answers 503.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'items-down' } });

test('shopper sees an error and a way to retry when the items are down', async ({ page }) => {
  await page.goto('/');

  await test.step('load the items while the API is down', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByRole('alert')).toHaveText("We couldn't load the items (status 503).");
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toHaveCount(0);
  });

  await test.step('the side panel still loads', async () => {
    await expect(page.getByRole('list', { name: 'Recommendations' }).getByRole('listitem')).toHaveText(['plum']);
  });
});
```

Scope the matching rule to the header, the path and the method:

```text
(header[X-Chaos-Scenario] IS "items-down") AND (location IS "/items") AND (command IS "GET")
```

In the test config, the rule carries that query as `filterQuery` and its compiled form as `conditions`, which the responder matches:

```json
{
  "chaos": {
    "rules": [
      {
        "id": "items-down",
        "name": "GET /items answers 503",
        "percent": 100,
        "scope": {
          "conditions": [
            { "filters": [ { "include": true, "header": { "key": "X-Chaos-Scenario", "value": "items-down" } } ] },
            { "filters": [ { "include": true, "detectedLocation": "/items" } ] },
            { "filters": [ { "include": true, "detectedCommand": "GET" } ] }
          ],
          "filterQuery": "(header[X-Chaos-Scenario] IS \"items-down\") AND (location IS \"/items\") AND (command IS \"GET\")"
        },
        "effects": [ { "status": { "codes": [503] } } ]
      }
    ]
  }
}
```

Three details make the scoping work:

- `command IS "GET"` keeps the rule off the CORS preflight. A custom header makes the browser send an `OPTIONS` request before a cross-origin call. A rule that matches the preflight breaks it, and the journey sees a CORS error instead of the failure it was written for. Name the method of the call you mean to break.
- Headers are not part of the request signature, so every scenario matches the same recorded call. One recording serves every journey, and all of them run together in one replay.
- Any request header can narrow a rule further. In the lab, the page numbers its attempts in an `X-Attempt` header, and a rule scoped to `(header[X-Attempt] IS "1")` fails only the first attempt, so the journey can check that the retry recovers.

## Effects for a journey

These effects change what the page receives in ways a journey can assert:

| What the page should cope with | Effect in the test config |
|---|---|
| A call that fails | `{ "status": { "codes": [503] } }` |
| A call that takes seconds longer | `{ "latency": { "mode": "LATENCY_MODE_FIXED", "fixedMs": 3000 } }` |
| A body that will not parse | `{ "body": { "kind": "BODY_KIND_CORRUPT" } }` |
| A field that comes back empty | A `payload` effect with `PERTURBATION_NULL`, below |

A `payload` effect changes one field inside the JSON body and leaves the status at 200. Its path starts at `http.res.bodyBase64.`, and an array index is a path segment, so this effect sets the first item's `price` to `null` in a body that is a JSON array:

```json
{
  "payload": {
    "extractor": { "type": "json_path", "config": { "path": "http.res.bodyBase64.0.price" } },
    "perturbation": "PERTURBATION_NULL"
  }
}
```

[Payload chaos](../../concepts/chaos.md#payload-chaos) lists the other perturbations.

To test a call that never answers, add latency longer than the page's own timeout for that call. A page that gives up on a side panel after two seconds sees an 8-second delay the same way it would see a call that hangs:

```json
{ "latency": { "mode": "LATENCY_MODE_FIXED", "fixedMs": 8000 } }
```

The delay is capped at the generator's `requestTimeoutSeconds` when the test config sets one, and at 30 seconds otherwise. A rule's `maxLatencyMs` lowers the cap; see [Chaos Engineering](../../concepts/chaos.md#response-delay-is-no-longer-capped-at-5-seconds).

## See which calls were perturbed

Every perturbed response carries an `X-Speedscale-Chaos` header, which the browser receives, and the same value as a tag on the saved traffic. It names the effect and the rule:

```text
effect=status code;status=503;rule=items-down
```

On your machine, the saved traffic is in the folder `proxymock replay` writes to, which `--out` sets; open it with `proxymock web --in <output folder>` to filter the calls by chaos. In a cluster replay that sends its report to Speedscale cloud, the report's traffic carries the tag on each perturbed call. An untouched response carries no marker at all.

## Run a control with no rules

A chaos journey that passes might pass for the wrong reason, such as an assertion too loose to notice the failure. Run the journeys once with no rules: start the mock server without the test config, or use a test config with no `chaos.rules`:

```bash
proxymock mock --in <recording> --no-passthrough
```

Every journey that expects a failure should now fail, and only the journeys with no rule should pass. That result shows the green chaos run came from the rules. The lab adds a third run against a build of the frontend with its failure handling taken out, to show that the journeys catch a regression.

## Next steps

- [Break one backend dependency](./dependency-failures.md): keep your services live and fail one external provider behind them.
- [Chaos Engineering](../../concepts/chaos.md): every effect and knob, how a rule is selected, and reproducible runs.
- [Write journeys](./write-journeys.md): what a spec needs and how steps are named.
- [Mocks and real APIs](./mocks-and-real-apis.md): how each call the browser makes is answered.
- [The browser chaos lab](https://github.com/speedscale/mock-lab/tree/main/labs/browser-chaos): seven journeys and their rules, with a control run and a fragile build, locally and in minikube.
