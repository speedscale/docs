---
title: Review page content
description: "Find mistakes no assertion checks for on the pages your browser journeys open: typos, raw template text, wrong prices, covered text and broken images. Learn how to turn the review on, what is sent to the model, how to fail a run on new findings, and how to accept one that is right."
sidebar_position: 3
---

# Review page content

A journey checks what you wrote assertions for. A page can pass every one of them and still greet shoppers with `{{name}}`, misspell the headline or show a price the API never returned. The page review looks at every page your journeys open and reports mistakes like these. You add nothing to the journeys.

It is off by default, and when it is on, its findings fail nothing until you say so.

This needs proxymock newer than v2.5.1701.

## Turn it on

Add `--browser-review-model` to a replay, with a model that reads images:

```bash
proxymock replay --in proxymock/recorded --browser e2e/journeys --test-against http://localhost:5173 \
  --browser-proxy http://localhost:4140 --browser-review-model openai.gpt-5.6-luna
```

```text
  ✓ shopper checks delivery and adds a mug to the cart (product.spec.ts:5) 791ms
      page review (high, new): amount "$61.00", expected "$16.00" (the API returned it) on /cart [2f414e861daa2aac]

Browser journeys: 5 passed, 0 failed, 0 skipped
Page review: 30 page(s) reviewed by openai.gpt-5.6-luna
```

Every step of that journey passed. Each finding names the mistake, the text that should be there when the review can tell, the page and an ID. `replay-summary.md` in the replay output lists the findings in a table with their screenshots.

| Flag | What it does |
| --- | --- |
| `--browser-review-model <model>` | The model to ask. It must read images. Turns the review on. |
| `--browser-review-provider <provider>` | `openai-compatible`, `openai`, `anthropic`, `bedrock` or `azure-openai`. The default is `openai-compatible` with `--browser-review-endpoint`, else `bedrock`, which uses your AWS credentials. |
| `--browser-review-endpoint <url>` | The API root of an OpenAI-compatible server, such as `http://localhost:11434/v1` for Ollama, or an Azure OpenAI resource. |
| `--browser-review-api-key-env <name>` | The environment variable that holds the API key, for `openai`, `anthropic` and `azure-openai`. |

### In a cluster or Speedscale cloud

In the dashboard, select **Review page content** in the replay form's test settings. From the command line, add `--browser-review` to `proxymock cluster replay start` or `proxymock cloud replay`. In a test config, set [`pageReview.enabled`](../../reference/configuration/browser.md#page-review).

These replays ask your Speedscale tenant's configured model, so the four flags above do not apply. If the tenant has no model that reads images, the replay form says so before you start, and the run uses only the checks that need no model. The same is true of a cluster replay that runs without Speedscale cloud.

## What it looks for

Some mistakes are found without a model. With `proxymock replay`, `--browser-review` without a model runs just these checks, and sends the pages nowhere:

- Template or code text shown to the visitor, such as `{{stock}}`, `${name}`, `undefined`, `NaN` or `[object Object]`. Text the page shows as code is left out.
- Text drawn over other text, or covered by another element.
- Images that do not load.
- A page wider than the window, so the visitor has to scroll sideways.
- Amounts in more than one currency.

A model also reads each page for:

- Typos and broken grammar.
- Text in another language than the rest of the page.
- Amounts, counts and dates that disagree with each other or with the API response behind them.
- Content that belongs to another product or page.
- Content that is cut off or missing.

The model's answers are checked against the page before they are reported. A finding that quotes text the page does not show is dropped.

:::note
A model can miss a mistake, and it can report something you meant. Use the review next to your assertions, not in place of them. To check totals to the cent, use a [CSV of expected prices](./scenarios.md).
:::

## What is sent to the model

For each page, the model gets:

- A screenshot of the whole page.
- The page's visible text and the values in its form fields.
- The page's path and query, its language, and the time its clock showed.
- The API responses the page had received, up to 24 KB of them.
- Your [notes](#say-what-is-intended).

Password fields are painted over in the screenshot. Passwords the journey typed and the run's secrets are replaced in the text, and so are response fields whose names say they hold a password, token, key or session. Nothing else is hidden: a customer's name or address on the page is in the screenshot. Choose a model that may see your app's pages, or run one on your own machine through `--browser-review-endpoint`.

Pages are captured while the journey runs and reviewed after every journey has ended, so the model's time is not part of a journey's duration. Only the last attempt of a retried journey is reviewed. The replay keeps the screenshots of pages with findings and deletes the others.

## Read the findings

Each finding has a confidence of high, medium or low, and says two more things.

**Whether it is new.** The review compares each page with your last runs: the workspace's earlier replay outputs on your machine, or the snapshot's earlier reports in Speedscale cloud. A finding the page already had is marked `seen before`. One that was fixed and came back is new again, and so is different text in the same place. When there is no earlier run to compare with, such as in a CI job that starts from a clean checkout, every finding is new.

**Where a wrong value came from.** `the API returned it` means an API response holds the wrong value the page shows, so look at the backend or the recording. Without it, start with the frontend.

In a report, open the **Journeys** tab. The line above the table counts the findings and the pages reviewed. Expand a journey to see its findings, and select **Screenshot** to see the page with the mistake outlined. proxymock web's **Journeys** view lists the same findings for local runs.

![The screenshot of a finding in the report: the demo shop's cart page, with the mug's price of $61.00 outlined in red above a subtotal of $16.00](./images/report-page-review-screenshot.png)

### Pages that were not reviewed

A page the model did not review is counted as not reviewed, never as clean, with the reason:

```text
Page review: 0 page(s) reviewed, 30 not reviewed: no model was named with --browser-review-model
```

Other reasons are a model that reads no images, a model that stopped answering, and a [limit](#limits) that was reached. The checks that need no model still ran on those pages.

## Fail a run on new findings

Run the review for a while without failing anything, and accept or fix what it finds. Then turn on the gate:

| Flag | In the replay form | What it does |
| --- | --- | --- |
| `--browser-review-fail-on high` | **Fail a journey on new findings** | Fail a journey with a new finding of at least this confidence: `high`, `medium` or `low`. |
| `--browser-review-required` | **Fail a journey when a page was not reviewed** | Fail a journey when the model did not review one of its pages, so an unavailable model cannot pass a release. |

```text
  ✗ shopper sees today's deal and picks on the home page (browse.spec.ts:3) 775ms
      page review: 1 finding(s) of high confidence: typo "Cloud native swag, shippd fast", expected "Cloud native swag, shipped fast" on /
```

The gate leaves alone what earlier runs only warned about, so turning it on does not fail the next run for old mistakes. In a CI job without earlier runs nothing is old, so fix or accept the findings first. A finding that has failed a run keeps failing until it is fixed or accepted: running again does not turn it into an old one.

With either flag, a journey that showed no page to review also fails.

To gate the replay instead of each journey, set a [goal](./read-results.md#goals) such as `browserReviewNewHighCount` at most `0`.

## Accept a finding that is right

A brand name can look like a typo. Accept the finding with a reason, and it no longer counts or fails a journey. Later runs still list it as accepted in the report. If the text changes, that is a new finding.

On your machine, accept it by the ID the replay printed:

```bash
proxymock journeys findings accept 3f0c9a1b2d4e5f60 --reason "the brand spells it this way"
```

This writes `browser-accepted-findings.json` in the workspace. Commit it beside the journeys, so CI and your teammates run with the same list. `proxymock journeys findings list` shows what is accepted, and `proxymock journeys findings revoke <id>` makes a finding count again. You can also select **Accept** in proxymock web's **Journeys** view.

In a report, select **Accept** beside the finding and say why. This applies to every later replay your tenant runs in Speedscale cloud, and is logged in the activity feed. **Count it again** undoes it. A replay started from proxymock also carries the workspace's own file.

## Say what is intended

When the review keeps reporting something your app does on purpose, tell the model with a note:

```bash
--browser-review-note "product pictures are emoji" --browser-review-note "prices exclude tax until checkout"
```

In the replay form, write one note per line under **What is intended**. Notes go to the model only. The checks that need no model do not read them, so accept their findings instead.

## Limits

One run asks the model about at most 50 different pages. `--browser-review-max-pages` changes that. It spends at most 5 minutes asking, which [`pageReview.maxTime`](../../reference/configuration/browser.md#page-review) changes, and it stops early when the model fails three times in a row.

Pages that look the same are asked about once. A page that has not changed since an earlier run is not asked about again, and its earlier answer is used:

```text
Page review: 30 page(s) reviewed by openai.gpt-5.6-luna (30 unchanged, not asked again)
```

A page that shows the current time or a random value changes on every run. [Pin the clock and the random seed](./isolation-test.md) to keep it the same.

## Next steps

- [Read the results](./read-results.md): the rest of the Journeys tab, and the metrics goals can use.
- [Page review settings](../../reference/configuration/browser.md#page-review) in the test config.
- [Accessibility scans](./playwright-config.md#accessibility-scans) check the same pages against the WCAG rules.
- [Try it in the demo shop](https://github.com/speedscale/mock-lab/tree/main/labs/frontend-isolation), which can show six mistakes on purpose.
