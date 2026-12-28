---
title: Run only the journeys a change can affect
description: "Choose browser journeys from a pull request's changes: proxymock ties each changed file to the journeys that loaded it, called its API or opened its page, runs those, and reports which ones it left out and why."
sidebar_position: 3
---

# Run only the journeys a change can affect

A large set of journeys takes a while, and most pull requests touch only a few pages. With `--browser-affected`, a replay runs the journeys your changes can affect and lists the ones it left out, with the reason for each. A journey it cannot judge runs.

## See what a change affects

First run the journeys once, so there is a passing run to go by:

```bash
proxymock replay --in proxymock/recorded-shop --browser e2e/journeys --test-against http://localhost:5173
```

Change some code, then list the journeys it can affect. Nothing is run:

```bash
proxymock journeys affected e2e/journeys
```

```text
The changes since origin/main (822d419) can affect 1 of 2 journeys

Affected
  shows the cart total (cart.spec.ts:3)
      src/pages/Cart.ts is loaded by it

Not affected
  lists orders (orders.spec.ts:2)
      src/pages/Cart.ts is not loaded by it
```

Changes are counted from the branch your work is headed for: the pull or merge request's target branch in CI, otherwise the default branch of `origin`. Uncommitted changes count too. Name another branch or commit with `--since`, and add `--json` for a script.

To run the affected journeys, add `--browser-affected` to the replay:

```bash
proxymock replay --in proxymock/recorded-shop --browser e2e/journeys \
  --test-against http://localhost:5173 --browser-affected
```

`proxymock journeys run` takes the same flag. The proxymock MCP server offers it to a coding agent as the `browser_journeys` tool's `affected` action.

## How it decides

A replay in a git repository saves what each journey that passed reached: the source files its pages loaded, the API calls it made and the pages it opened. A changed file is compared with that.

| Changed file | Journeys that run |
|---|---|
| A frontend source file | The ones whose pages loaded it. This needs a dev server that serves source files one by one, such as Vite's. |
| An OpenAPI file | The ones that call an operation the change touches. |
| A recorded request in the replay's recording | The ones that make that call. |
| A journey's spec, or a helper it imports | That journey. |
| A README, or a unit test | None. |
| Anything else, such as backend code, a lockfile or build settings | All of them, unless a rule says what the file is for. |

A new journey runs, and so does one with no passing run to compare with. When the frontend is served as a built bundle, proxymock cannot tell which source files a page loaded, so a change to one runs every journey unless a rule covers it.

Pages a journey opens for a second user, or in `beforeAll`, count too. A browser that a spec launches itself, such as with `chromium.launch()`, is not seen, so that journey always runs. When a global setup launches one, every journey runs; sign in with a [setup project](https://playwright.dev/docs/auth) instead.

## Add rules for backend code

A browser cannot see which backend file answers a call. Say so in `proxymock/browser-change-rules.json`, and commit it next to your journeys:

```json
{
  "rules": [
    { "files": ["services/orders/**"], "calls": ["* /api/orders/**"] },
    { "files": ["web/cart/**"], "pages": ["/cart"] },
    { "files": ["infra/**"], "journeys": ["smoke.spec.ts"] },
    { "files": ["docs/**"], "none": true },
    { "files": ["packages/theme/**"], "all": true }
  ]
}
```

`files` are paths from the top of the repository. Each rule also has one of these:

| Field | The files affect |
|---|---|
| `calls` | Journeys that make a matching call, as `METHOD /path`. `*` is any method. |
| `pages` | Journeys that open a matching page. |
| `journeys` | Journeys in these spec files. |
| `none` | No journey. |
| `all` | Every journey. |

A rule can have `calls`, `pages` and `journeys` together. In a pattern, `*` matches within one path segment, `**` matches any number of them, and `{id}` matches one. When a file with no rule makes every journey run, proxymock names the file and prints a rule to start from.

A rule is trusted as written. If a service also changes answers for other calls, list those too, or its journeys are left out by mistake.

## In a pull request

Set `browser-affected` on the [GitHub Action or the GitLab component](../../proxymock/guides/cicd.md#run-only-the-affected-journeys). The choice is made on pull and merge requests only, so the default branch still runs every journey. That full run is what the next pull request is compared with.

The replay summary and its comment list the journeys left out and why. In the JUnit report they are skipped cases with the reason as the message. proxymock web's **Journeys** view and a report's **Journeys** tab list them below the results:

![proxymock web's Journeys view for a run with one journey passed and one left out, with the changed file that journey does not load](./images/affected-journeys-web.png)

A run in which no journey is affected passes. Journeys left out count neither for nor against the replay's goals.

## Limits

- Files git ignores, such as `.env`, are not compared. Run every journey after changing one.
- A change outside the repository, such as a deployed backend or a feature flag, is not seen. Keep running every journey on the default branch.
- It cannot be combined with `--browser-shard`, and it is not available for cluster or cloud replays.
