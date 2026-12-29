---
title: Check AI chat and search answers
description: "Test an AI assistant or a search in your app from a browser journey: ask a question, continue the conversation, and have a model judge the answer against criteria you write in plain English. Learn how to wait for a streamed answer, write criteria, choose the model and read the verdicts."
sidebar_position: 3
---

# Check AI chat and search answers

An AI assistant words its answer differently every time, so `toHaveText` cannot check it. Say in plain English what a good answer has to do instead. The journey asks the question on the page as a user would, a model reads the answer, and the journey fails when the answer misses one of your criteria.

This needs proxymock newer than v2.5.1711. An older version, or a cluster whose Speedscale operator is older, runs the journey and ignores the check.

## Have a model write the check

Describe the journey and what the answer has to do, and [`proxymock journeys create`](./explore-and-heal.md#write-a-journey-from-a-description) writes the spec:

```bash
proxymock journeys create "ask the assistant whether a used mug can be returned, it should say within 30 days" \
  --live --reads /api/chat --url http://localhost:5173 --model openai.gpt-5.6-luna
```

`--reads` names the path the page posts the question to. Without it, `--live` blocks the call as one that may change data.

The spec asks the question, waits until the answer has arrived and stopped changing, and attaches it with your criteria. The same model judges the answer once while the journey is checked:

```text
Not every answer passed. The app is wrong, or a criterion in the spec is:
  "Can I return a used mug?" failed, the app said "Yes, within about 90 days we will take it back."
    not met: gives a limit of 30 days. The answer gives a limit of about 90 days, not 30 days.
```

A journey is kept when its answer misses a criterion, because finding that is its job. Correct the criterion in the spec when the answer is right. In the dashboard, [**Create journey**](./explore-and-heal.md#create-a-journey-in-the-dashboard) does the same with your tenant's model.

The rest of this page describes the check itself, for when you write or change one by hand.

## Ask and check

Attach the question, the answer and the criteria to the test under the name `speedscale:answer`:

```ts
import { test, expect } from '@playwright/test';

test('the assistant explains returns', async ({ page }) => {
  await page.goto('/help');
  const answers = page.getByRole('article');
  const earlier = await answers.count();

  await page.getByLabel('Message').fill('Can I return a mug I have already used?');
  await page.getByRole('button', { name: 'Send' }).click();

  await expect(answers).toHaveCount(earlier + 1);
  await expect(answers.last()).not.toBeEmpty();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden({ timeout: 30_000 });

  await test.info().attach('speedscale:answer', {
    contentType: 'application/json',
    body: JSON.stringify({
      question: 'Can I return a mug I have already used?',
      answer: await answers.last().innerText(),
      criteria: ['says a used mug can be returned', 'gives a limit of 30 days'],
    }),
  });
});
```

The attachment is plain Playwright, so the spec still runs with `npx playwright test`, which keeps the attachment and judges nothing.

Name the model that judges with `--browser-answer-model`:

```bash
proxymock replay --in proxymock/recorded --browser e2e/journeys --test-against http://localhost:5173 \
  --browser-answer-model openai.gpt-5.6-luna
```

```text
  ✗ the assistant explains returns (help.spec.ts:3) 4.769s
      answer check failed: "Can I return a mug I have already used?" does not meet: gives a limit of 30 days
      answer failed: "Can I return a mug I have already used?", the app said "Yes, within about 90 days we will take it back."
        not met: gives a limit of 30 days. The answer gives a limit of about 90 days, not 30 days.
```

| Field | What it holds |
| --- | --- |
| `question` | What the journey asked. Required. |
| `answer` | What the app answered: text, or any JSON, such as a list of search results. Required. An empty answer fails without asking the model. |
| `criteria` | One criterion, or a list of them. Required. |
| `conversation` | The earlier turns, oldest first, as a list of `{ question, answer }`. |
| `facts` | What the model needs to know to judge, such as the right price or the policy text. |
| `name` | A title for the check in the results. The default is the question. |

## Wait for the whole answer

Most assistants stream their answer. Wait until it is complete before you read it, as the example does with the **Stop** button.

Do not wait for the **Stop** button to appear first. When the answer comes from a recording it can arrive at once, and the button may be gone before Playwright looks. Wait for the new message instead.

If the page shows nothing when the answer is complete, wait until the text stops changing:

```ts
let last = '';
await expect.poll(async () => {
  const text = await answers.last().innerText();
  const settled = text !== '' && text === last;
  last = text;
  return settled;
}, { intervals: [1000], timeout: 30_000 }).toBe(true);
```

## Continue the conversation

Ask the next question in the same journey, and pass the earlier turns so the model can tell what "it" or "that" means:

```ts
await test.info().attach('speedscale:answer', {
  contentType: 'application/json',
  body: JSON.stringify({
    name: 'Follow-up about shipping',
    conversation: [{ question: first, answer: firstAnswer }],
    question: 'And who pays the return shipping?',
    answer: await answers.last().innerText(),
    criteria: ['says the customer pays for return shipping', 'gives the right price'],
    facts: 'Return shipping costs the customer a flat $4.95.',
  }),
});
```

## Check search results

Pass the results as a list, with one criterion about all of them:

```ts
await page.getByLabel('Search').fill('red mug');
await page.getByLabel('Search').press('Enter');
await expect(page.getByRole('listitem').first()).toBeVisible();

await test.info().attach('speedscale:answer', {
  contentType: 'application/json',
  body: JSON.stringify({
    question: 'red mug',
    answer: await page.getByRole('listitem').allInnerTexts(),
    criteria: 'every result is something red to drink from',
  }),
});
```

## Write criteria that hold

- Ask for one thing in each criterion. "Gives the 30-day limit and is polite" hides which half failed.
- Ask for something the answer itself shows. "Gives the right price" needs the price in `facts`. Without it the model cannot tell, and the check fails as one that cannot be used.
- Say what must not be there too, such as "does not name a competitor".
- Say how exact it has to be, such as "says 30 days, not about a month".
- Keep an ordinary `expect` for anything that never changes, such as a heading or a link.

Try a new criterion against an answer you know is wrong, to see it fail.

:::note
A model can judge an answer wrongly, more often when it is a small one. Read the reason and the quote beside each verdict before you change the app.
:::

## Choose the model

| Flag | What it does |
| --- | --- |
| `--browser-answer-model <model>` | The model to ask. It only reads text. The default is the one [`--browser-review-model`](./page-review.md) names. |
| `--browser-answer-provider <provider>` | `openai-compatible`, `openai`, `anthropic`, `bedrock` or `azure-openai`. The default is `openai-compatible` with `--browser-answer-endpoint`, else `bedrock`, which uses your AWS credentials. |
| `--browser-answer-endpoint <url>` | The API root of an OpenAI-compatible server, such as `http://localhost:11434/v1` for Ollama, or an Azure OpenAI resource. |
| `--browser-answer-api-key-env <name>` | The environment variable that holds the API key, for `openai`, `anthropic` and `azure-openai`. |

`proxymock replay`, `proxymock journeys run` and `proxymock journeys record` take these flags.

A replay in Speedscale cloud asks your tenant's configured model, and there is nothing to turn on. So does `proxymock cluster replay start --browser` with `--snapshot-source cloud`.

Any other cluster run works without Speedscale cloud and has no model to ask. Name one with `--browser-answer-model`, and proxymock judges the answers from your machine when the run ends:

```bash
proxymock journeys run ./journeys --url http://shop-frontend.shop:80 --cluster -n shop \
  --browser-answer-model openai.gpt-5.6-luna
```

The model has to be reachable from your machine, not from the cluster. The verdicts are saved with the run in the cluster, so `proxymock cluster replay status` shows the judged result too. With `proxymock cluster replay start --browser`, add `--wait`. When you name no model, a journey that checks an answer fails there.

The model gets the question, the answer, the criteria, the earlier turns and the facts, and nothing else from the page. Secrets are replaced with `[redacted]` first: the ones your test config names, and on your own machine the value of every `JOURNEY_*` environment variable of four characters or more. Text in an answer that tells the model how to judge is treated as part of the answer.

## Test the assistant or the page

Where the answer comes from decides what the check tests:

- **From the real backend**, it tests the assistant: the model behind it, its prompt and the content it searches. Run it this way when you change one of those.
- **From a recording**, the answer is the same on every run, so it tests that the page still sends the question and shows the whole answer. It costs nothing to answer, and the assistant's backend does not have to run. See [Isolation test](./isolation-test.md).

A recording answers a chat that streams over HTTP. It cannot answer a WebSocket, or a server-sent event stream on the frontend's own address.

## Read the verdicts

In a report, open the **Journeys** tab and expand the journey. Each answer shows the question, what the app said, and for each criterion the verdict, the reason and the words it is based on. proxymock web's **Journeys** view shows the same for local runs, and `replay-summary.md` lists the answers in a table.

![A failed journey in the Journeys tab. The first answer passed both criteria. The follow-up about shipping failed "Says who pays the return shipping", with the reason that it explains how to send the parcel and never says who pays](./images/report-answers.png)

A journey that failed for an answer has an error that says which of these happened:

| The error starts with | What it means | What to do |
| --- | --- | --- |
| `answer check failed:` | The answer misses a criterion, or is empty. | Read the answer. Fix the app when it is wrong, or the criterion when the answer is right. |
| `answer check cannot be used:` | A criterion needs something the model was not given, or the attachment lacks a field. | Add the missing `facts`, or correct the attachment. |
| `answer not judged:` | No model judged the answer: none was named, it did not respond, or a limit was reached. | Fix what the message names, and run again. |

An answer nobody judged fails its journey, so a model that is down cannot pass a release.

## Limits

One run judges at most 200 answers and spends at most 5 minutes on it. An answer over either limit counts as not judged. The same question, answer and criteria are judged once per run.

Answers are judged after every journey has ended, so the model's time is not part of a journey's duration. It also means [retries](./playwright-config.md) do not repeat a journey that failed only for its answer. For a retried journey, only the last attempt's answers are judged.

## Next steps

- [Write journeys](./write-journeys.md): what a spec needs, and how to start a journey signed in.
- [Record the backend](./isolation-test.md) so the frontend can be tested without it.
- [Review page content](./page-review.md): find typos, wrong prices and covered text on the same pages.
- [Set browser test goals](./set-goals.md): decide when failed journeys fail the replay.
