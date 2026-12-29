---
title: Explore and heal journeys
description: "Let proxymock discover the journeys worth testing in a frontend with no recording, write a Playwright journey from a recorded user session or from a description, by finding the clicks and form fills that make the user's API calls with the API answered from the recording, and propose a new locator for a step whose element moved, accepted only when the journey makes the same API calls as the last run where it passed."
sidebar_position: 2
---

# Explore and heal journeys

`proxymock journeys` writes and repairs journeys with the frontend's API calls answered from a recording by `proxymock mock`. The mock passes nothing through: a call the recording does not have gets a miss instead of reaching the real host. Nothing proxymock clicks reaches a real backend, so exploring a form that places an order or deletes a record changes nothing. The exceptions are discover, which has no recording yet, and create with `--live`, for a screen no recording reaches: they use the live backend and record what they call, with every call that may change data blocked unless you pass `--allow-writes`.

Each command judges a step by the API calls it makes, which Speedscale already records for every step:

- **explore** writes a journey from a recorded user session. A step counts only when the mock answers its call from the recording.
- **create** has a model write a journey from a description. The journey is kept only when it passes a replay with every call answered from the recording, or with `--live`, from the recording of the calls it made itself.
- **discover** is for a frontend with no recording yet. It follows the frontend's links, records the live API calls on the way, and has a model plan the journeys to test.
- **heal** proposes a new locator for a step whose element moved. A replacement counts only when the journey then makes the same API calls, for the same products and quantities, as the last run where it passed.

All need `node` and `@playwright/test` with Chromium, found the same way as for [running journeys on your machine](./run-locally.md).

## Explore a recorded session

Use this when you know the API path a user took, such as signing in and opening an order, and want a Playwright spec for the UI path. The recording shows which calls happened. The tool tries actions on the current page to find the sequence that makes those calls. Review the resulting spec and add assertions for the outcome the user should see. [Writing Playwright assertions](https://playwright.dev/docs/writing-tests)

A recording holds what real users did, as API calls in order. `proxymock journeys explore` turns one user's calls back into the clicks that make them:

```bash
proxymock journeys explore --in proxymock/recorded --url http://localhost:5173
```

The frontend runs as it is now, with its current code. For each recorded call in turn, proxymock tries the page's links, buttons and forms until an action makes that call and the mock answers it from the recording:

- **Forms are filled with the recorded values.** A call that sent `{"email": "alice@example.com", "password": "..."}` is made by filling the form whose fields are named, labeled or placeholdered `email` and `password` and submitting it. A search sent as `?q=pens` fills a search box.
- **A click that makes no call is found too.** When a form sits behind a link, such as a "New order" page, proxymock tries a click followed by the next action.
- **Every attempt starts from a fresh page.** proxymock repeats the steps found so far before each attempt, so a click that changed the page cannot leak into the next one.
- **The browser's clock is set to the recorded time.** Before each step, the page's `Date.now()` is moved to the time that step's call was recorded. A page that asks for "the last 15 minutes" works the window out from its own clock, so without this it would ask for a window days after the recording and miss. The mock also counts times within five minutes of the recorded ones as equal.

It prints each step as it finds it, then writes `proxymock/journeys/explored-<session>.spec.ts` with the calls each step makes, and lists the recorded calls no action made, such as a call made on a timer. Write those steps by hand.

On a page with many controls exploring takes minutes, because each candidate runs in a fresh page. A call no action makes is skipped together with the same calls right after it, and exploring ends after three such calls in a row.

When the steps found stop replaying, exploring stops early and still writes them, saying why. A call the page repeats with different recorded answers, such as a list that grew during the session, can cause this: record one session per path, or explore again with `--start` at the later page.

```text
Wrote proxymock/journeys/explored-tok-alice.spec.ts: 6 step(s) making 7 of the session's 7 recorded call(s).

  1. open /
  2. fill email, password
     makes POST /api/login, GET /api/orders, GET /api/orders
  3. click page.getByRole('link', { name: 'Order #2', exact: true })
     makes GET /api/orders/2
  4. click page.getByRole('link', { name: 'Orders', exact: true })
     makes GET /api/orders
  5. click page.getByRole('link', { name: 'New order', exact: true })
  6. fill item, qty
     makes POST /api/orders, GET /api/orders
```

The spec is plain `@playwright/test`. Each step is a `test.step` named after the calls it makes. It waits for those calls and checks that each got the status the recording did, so the spec fails when the UI stops making them or a call starts failing. A text fill is retried until the field keeps its value, since a server-rendered form can clear what was typed while the page hydrates:

```ts
await test.step('fill email, password: POST /api/login, GET /api/orders, GET /api/orders', async () => {
  const call1 = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/login');
  const call2 = page.waitForResponse((r) => r.request().method() === 'GET' && new URL(r.url()).pathname === '/api/orders');
  await expect(async () => {
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('alice@example.com');
    await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveValue('alice@example.com', { timeout: 1000 });
  }).toPass();
  await expect(async () => {
    await page.getByLabel('Password', { exact: true }).fill(process.env.JOURNEY_PASSWORD ?? '');
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue(process.env.JOURNEY_PASSWORD ?? '', { timeout: 1000 });
  }).toPass();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  expect((await call1).status(), 'POST /api/login').toBe(200);
  expect((await call2).status(), 'GET /api/orders').toBe(200);
});
```

A secret field, such as a password, PIN or API key, is read from a `JOURNEY_<FIELD>` environment variable and never written into the spec. proxymock prints the variables the spec reads. Set them to the recorded values to replay the journey against the recording. A secret is also left out of the explore's `--json` output and the report.

Add assertions for what the user should see, as for any [journey you write](./write-journeys.md), then replay it with the command proxymock prints.

### Pick the session

By default proxymock follows the longest session of a user who got a successful response. A session whose every call failed, such as a client's negative tests with an expired token, comes after those, and calls no session claims come last. List the sessions and pick one by its id or a prefix of it:

```bash
proxymock journeys explore --in proxymock/recorded --list
proxymock journeys explore --in proxymock/recorded --url http://localhost:5173 --session tok-bob
```

A visit usually starts with a sign-in that has no session yet, so proxymock puts a call made before a session existed into the session it opened: the one whose id its response returned, such as the token a login hands out, or else the session that starts right after it.

Sessions are grouped by user. A session keyed by a raw JWT, as a backend that reads the `Authorization` header records it, is named by the token's `sub` claim, so every token one user signs in with makes one session.

The mock loads only the chosen user's calls and the calls no session claims, such as a config fetch before sign-in. Another user's response never answers the explored user, and a recording of a whole service loads quickly. proxymock keeps that mock in `proxymock/explored/<name>`, and the replay command it prints points `--in` there.

### Which recordings work

- **A recording of the browser**, from `proxymock record --browser` or a browser sent through `proxymock record`, has the frontend's calls as it made them.
- **A recording of the backend**, such as a snapshot of the API service, has the same calls inbound. proxymock answers them as outbound calls for the browser, and leaves out the page, its scripts and its images so the frontend loads as it is now. A replay of the journey answers them the same way: see [Recordings of the backend](./mocks-and-real-apis.md#recordings-of-the-backend).
- **A recording made under another host**, such as an API recorded in a cluster as `orders.shop.svc`, needs `--api-host` set to the host the frontend calls, such as `--api-host localhost:8080`.
- **A frontend on the recorded host.** Calls are matched by host, so explore at the address the recording saw: a session recorded at `http://127.0.0.1:8080` does not match one explored at `http://localhost:8080`.

- **An API on the frontend's own origin works too.** The frontend loads straight from its own server, so proxymock sends the page's fetch and XHR calls to that host and port, such as `/api` behind a dev server, to the mock from inside the browser. They never reach the real backend.

If no action makes any recorded call, check that the frontend calls the recorded host, and that `--start` names the page the user started on.

## Write a journey from a description

Without a recorded session to follow, describe the journey and let a model write it:

```bash
proxymock journeys create "sign in as alice@example.com, open the Notebook order and check its page shows Order #2" \
  --in proxymock/recorded --url http://localhost:5173 --name notebook-order \
  --model qwen3:14b --model-endpoint http://localhost:11434/v1
```

The model uses the frontend one action at a time, with every API call answered from the recording:

- **It reads the page and picks one action.** Each turn it gets the goal, the steps so far, the current URL and the page's accessibility tree, and answers with a click, fill, key press, selection or assertion on a plain Playwright locator.
- **It sees what each action did to the API.** proxymock tells it which calls the action made and whether the recording answered them, so it backs off a path the recorded traffic does not cover.
- **It never sees a secret.** A password is filled from a `JOURNEY_<NAME>` environment variable that the browser reads itself. The model names the variable and never gets its value, and whatever is typed into a password field is masked in the page it reads.

When the model says the goal is reached, the actions that worked become a spec, one `test.step` each, ending with the assertions the model made. proxymock then replays the spec against the recording. It is written to the journeys directory only if it passes with every call answered from the recording; otherwise proxymock prints the spec and why it was not kept.

```text
  1. Open the start page (ok)
  2. Type the email (ok)
  3. Type the password (ok)
  4. Click Log in button (ok)
  5. open Notebook order (ok)
  6. Check if Order #2 heading is visible (ok)

Wrote proxymock/journeys/notebook-order.spec.ts; it passed a replay against the recording.
It reads JOURNEY_PASSWORD from the environment.
```

When the description says what an AI chat or a search should answer, the spec has a model judge the answer instead of comparing its text. See [Check AI chat and search answers](./check-ai-answers.md#have-a-model-write-the-check).

| Flag | What it does |
| --- | --- |
| `--model <model>` | The model that plans the journey, such as `qwen3:14b` or `claude-sonnet-5-5`. |
| `--model-provider <provider>` | `openai-compatible`, `openai`, `anthropic`, `bedrock` or `azure-openai`. The default is `openai-compatible` with `--model-endpoint`, else `bedrock`, which uses your AWS credentials. |
| `--model-endpoint <url>` | The API root of an OpenAI-compatible server, such as Ollama, vLLM or LM Studio. |
| `--model-api-key-env <name>` | The environment variable that holds the API key, for `openai`, `anthropic` and `azure-openai`. |
| `--max-steps <n>` | The most actions the model may take (default 20). Three failed actions in a row also end the run. |
| `--hint <notes>` | Notes for the model, such as which account to sign in with. Never a secret. |
| `--scenarios <file>` | A CSV whose rows the journey runs once each, such as one product and quantity per row, with a [total to check](./scenarios.md). |

### Write one against the live backend

`create` answers from a recording, so it can only reach screens whose calls the recording has. For a screen no recording reaches yet, `--live` has the model use the live backend instead and checks the spec against the calls it made itself:

```bash
proxymock journeys create "open the latest report and check its summary" --live \
  --url http://localhost:5173 --model claude-sonnet-5-5
```

- **It records what it calls.** The browser goes through `proxymock record` into `proxymock/created-<time>` (`--record-to` picks another), and the spec is kept only if it then passes a replay against that recording.
- **Its clock waits for the model.** The browser's clock starts when the run does and moves only while an action runs, never while the model thinks, and the page's random values are seeded. The replay check starts its clock at the same time with the same seed, so a "last hour" window or a request ID the page makes comes out as recorded however slow the model was.
- **It changes nothing unless you let it.** Every call that may change data is blocked in the browser before it leaves: any method but `GET`, `HEAD` and `OPTIONS`, except GraphQL queries and gRPC, gRPC-web and Connect calls whose method name starts with a read verb, such as `Get`, `List`, `Retrieve`, `Search`, `Query`, `Preview` or `Export` (`proxymock journeys create --help` lists them all). The model is told the call was blocked, and a journey that needs one is not kept, with the blocked calls named. Form posts and beacons count too.
- **Block third-party scripts.** Tag managers, ad pixels and analytics send beacons as POST requests, so the write gate refuses a journey on a page that loads them. List each third-party host as a `--block` pattern, such as `--block '**/*.linkedin.com/**'`. Blocked requests never leave the browser, are not recorded and do not count as writes, and the replay check blocks them too.

| Flag | What it does |
| --- | --- |
| `--live` | Use the live backend, record its calls and check the spec against them. `--in` does not apply. |
| `--allow-writes` | Let the model make calls that may change data. Only against a backend you can test against. |
| `--reads <calls>` | Calls that only read although they do not look like it, so they are not blocked: an RPC method name such as `ServiceSaturation`, or the path of a `POST` such as `/api/chat`, with `*` for a part that varies. |
| `--block <pattern>` | A URL glob pattern of a third-party host to abort, such as `**/www.googletagmanager.com/**`. Repeat it for each host. |
| `--record-to <dir>` | Where to record the live API calls (default `proxymock/created-<time>`). |

Describe the journey in the words the page uses, such as the link text a user would click. A model writes what it can do on the page as it is now, so it cannot open a record by an id the page never shows.

The accessibility tree represents the page in terms of elements such as buttons, headings, and text fields, along with their accessible names. It gives the model information it can use to choose an action. The tree goes to the model you configure, so choose one that may process your app's page content. A local model keeps it on your machine. [How Playwright represents the accessibility tree](https://playwright.dev/docs/aria-snapshots)

## Discover journeys without a recording

A frontend nobody has recorded yet has no traffic to answer its calls from. discover browses it against its live backend, records what it calls, and has a model plan the tests:

```bash
JOURNEY_PASSWORD=... proxymock journeys discover --url http://localhost:5173 \
  --sign-in "sign in as alice@example.com" --hint "the password is in JOURNEY_PASSWORD" \
  --model qwen3:14b --model-endpoint http://localhost:11434/v1
```

- **It signs in when you ask.** `--sign-in` is a goal the model reaches first, the same way create works, so the crawl sees the pages behind the sign-in. `--storage-state` starts from a signed-in Playwright session instead.
- **It only follows links.** The crawl visits pages breadth first by their links, the way a user browses. It never clicks a button or submits a form, and it skips sign-out and delete links, so the backend sees only the reads the pages make. It visits a couple of pages per pattern, such as two orders rather than every order.
- **It records on the way.** The browser goes through `proxymock record`, so the crawl leaves a recording in `proxymock/discovered-<time>` (`--record-to` picks another).
- **The model plans the journeys.** It reads each page's title, API calls and accessibility tree and proposes the journeys a user takes, most valuable first, each with the page it starts on and whether it changes data.

```text
Visited 4 pages:
  http://localhost:5173/#/orders (0 API calls)
  http://localhost:5173/#/new (0 API calls)
  http://localhost:5173/#/orders/1 (2 API calls)
  http://localhost:5173/#/orders/2 (2 API calls)

Recorded 7 API calls in proxymock/discovered-2026-12-01_20-27-18

Planned 5 journeys, written to proxymock/journey-plan.md:
  1. sign in and open the orders page, then check it shows Order #1 and Order #2
  2. sign in and create a new order with item 'Desk lamp' and quantity 1, then check it appears in the orders list [changes data]
  3. sign in and open the Notebook order, then check its page shows Order #2 and 'Notebook x 3'
  4. try to open the Notebook order without signing in, then check it redirects to sign in
  5. sign in and open the Notebook order, then click 'Back to orders' and check the orders page is displayed
```

The plan goes to `proxymock/journey-plan.md`, with a `proxymock journeys create` command for each journey.

### Write the planned journeys

The crawl's recording has only what the crawl did, so a journey that signs in or submits a form makes calls the recording does not have yet. `--author` closes that gap: the model writes each planned journey as create does, but against the live backend through the recorder, so each journey's calls are recorded on the way. A spec is kept only when it then passes a replay against the recording.

```bash
proxymock journeys discover --url http://localhost:5173 --sign-in "sign in as alice@example.com" --author \
  --model qwen3:14b --model-endpoint http://localhost:11434/v1
```

```text
Planned 3 journeys, written to proxymock/journey-plan.md:
  1. sign in as alice@example.com, open the Notebook order, then check its page shows Order #2
     wrote proxymock/journeys/sign-in-and-open-an-order.spec.ts
  2. sign in as alice@example.com, create a new order for 'Laptop' with quantity 2, then check the new order appears in the orders list [changes data]
     not written: it changes data; pass --allow-writes to write it against this backend
  3. sign in as alice@example.com, open Order #1, then check the 'Back to orders' link returns to the orders list
     wrote proxymock/journeys/view-order-details-and-return.spec.ts
```

With `--author` the model clicks buttons and submits forms on the live backend, so point the frontend at a backend you can test against. A journey the plan says changes data, such as placing an order, is skipped unless you also pass `--allow-writes`. Without it, every call that may change data is also blocked in the browser, as for [`create --live`](#write-one-against-the-live-backend), so a journey the plan took for a read is not kept if it writes. The clock and random values are pinned the same way too.

| Flag | What it does |
| --- | --- |
| `--sign-in <goal>` | A goal the model reaches before the crawl, such as signing in. |
| `--storage-state <file>` | A Playwright storage state to crawl with, such as a signed-in session. |
| `--hint <notes>` | Notes for the model, such as which account to use or which pages to leave alone. Never a secret: it goes into the prompt. |
| `--max-pages <n>` | The most pages the crawl visits (default 25). |
| `--max-journeys <n>` | The most journeys the plan proposes (default 5). |
| `--author` | Also write each planned journey against the live backend, recording its calls. |
| `--allow-writes` | With `--author`, also write the journeys that change data, and let calls that may change data through. |
| `--reads <calls>` | With `--author`, calls that only read although they do not look like it: an RPC method name, or the path of a `POST`. |
| `--block <pattern>` | A URL glob pattern of a third-party host to abort in the crawl and each written journey. Repeat it for each host. |
| `--record-to <dir>` | Where to record the live API calls (default `proxymock/discovered-<time>`). |
| `--plan <file>` | Where to write the plan (default `proxymock/journey-plan.md`). |

The model flags are the same as for create. The pages' accessibility trees go to the model with passwords masked, and the recording holds the calls as made, sign-in included, like any `proxymock record` recording.

## Heal a journey whose element moved

A locator is the rule Playwright uses to find the element it will click or fill. A locator using the accessible name `Sign in` can stop finding a button after a copy change to `Log in`. If a user can still complete the same task, review a locator repair. Start with the failure evidence when the action worked and the result on the page changed. [Playwright locators](https://playwright.dev/docs/locators)

A journey that fails because a locator no longer finds its element, after a button was renamed or a link moved, can often be repaired without reading the trace:

```bash
proxymock journeys heal --in proxymock/recorded --browser journeys --url http://localhost:5173
```

`--url` takes the frontend as `--test-against` does, so `localhost:5173` works too.

proxymock runs the journeys with the API answered from the recording. For each one that fails on an action's locator, it looks at the page where the step failed and tries the elements that most resemble the lost one. It accepts a replacement only when the journey then makes the same API calls, for the same products and quantities, as the newest replay in which it passed, and either passes or fails only on a [scenario's total](./scenarios.md):

```text
sign in and open an order (shop.spec.ts): healed
  failed step: Click getByRole('link', { name: 'Order #2' }) at shop.spec.ts:8
  the journey passes and makes the same API calls as in the run where it last passed
  tried page.getByRole('link', { name: 'Order #1', exact: true }): the journey passes, but it makes GET /api/orders/1, which the passing run did not, and it does not make GET /api/orders/2
  tried page.getByRole('link', { name: 'Notebook details', exact: true }): accepted
  - await page.getByRole('link', { name: 'Order #2' }).click();
  + await page.getByRole('link', { name: 'Notebook details', exact: true }).click();
```

heal runs the journeys the way the passing run did: with its browser clock, random seed and recorded frontend, read from that run's results, such as an [isolation test](./isolation-test.md)'s. A call whose times are within five minutes of the passing run's counts as the same call, as the mock counts it.

The first link in the example resembles the lost one and lets the journey pass, but it opens another order, so it is not a heal. Comparing the API calls turns "the UI moved but the flow is intact" into a fact proxymock checks, rather than a judgment.

When several elements moved, proxymock heals the next failure after each accepted heal, up to five per journey, and accepts them together only when the whole journey passes.

### The same product and quantity

Two **Add to cart** buttons can send the same `POST /cart` for different products, and a recording can answer both. So heal also compares what each call sent. By default it compares these fields, in a request's path, query and body, in their common spellings such as `productId` and `product_id`:

- SKU
- product ID
- variant ID
- quantity

A replacement that changes one is rejected, and heal says which:

```text
  tried page.getByRole('button', { name: 'Add mug to cart', exact: true }): the journey passes, but it sends POST /cart/quote with productId etcd-mug, qty 1, which the passing run did not send
```

To compare more fields, [name them in the journey](./write-journeys.md#protect-what-a-journey-buys). When the passing run pinned both the browser's clock and its random seed, as an isolation test can, the page sends the same values every run, so heal compares the whole request body.

heal cannot read these fields in a binary body, such as gRPC-Web, or in values written inside a GraphQL query's text. GraphQL variables are compared.

### Review and apply the patch

heal never changes a journey on its own. It writes the accepted heals as a patch, `journey-heal.diff`, beside the journeys folder. Its paths start at your git repository's root, or at the patch's own folder outside a repository, and heal prints where to apply it from:

```bash
git apply e2e/journey-heal.diff
```

Run it again with `--write` to apply the heals to the journey files instead.

### Propose the fix as a pull request

With `--pr`, heal sends the fix for review instead of leaving it on your machine. It applies the patch to the base branch's copy of each journey, commits it to the branch `proxymock/heal/<base>` through the GitHub or GitLab API, and opens a pull request or merge request into the base branch:

```bash
proxymock journeys heal --in proxymock/recorded --browser e2e/journeys --url localhost:5173 --pr
```

The description lists each healed step with the old and new locator and the API calls that matched, and the failures heal left for a person. A later run for the same branch updates that request instead of opening another. Your checkout is not changed, and no git push is needed.

| Setting | Where it comes from |
| --- | --- |
| Repository | The CI job's repository, else the `origin` remote of the journeys' git repository. For a host whose name does not say GitHub or GitLab, add `--provider github` or `--provider gitlab`. |
| Base branch | `--pr-base`, else the pull request's source branch in a CI job, else the current branch. |
| Token | `GITHUB_TOKEN` or `GH_TOKEN`, with contents and pull requests write. On GitLab, `PROXYMOCK_GITLAB_TOKEN` or `GITLAB_TOKEN`, with the api scope and the Developer role. |

The GitHub Action and GitLab component run this for you after a failed replay; see [CI/CD](../../proxymock/guides/cicd.md#heal-journeys-as-a-pull-request).

### What heal leaves alone

- **Assertions.** A failed `expect` can be a real regression, so heal reports it and changes nothing. When a button was renamed and a [scenario's total](./scenarios.md) is also wrong, heal fixes the button, and the journey still fails on the total.
- **A button that suits only one row of a CSV.** The rows share the line heal changes, so a replacement must make every row's own API calls.
- **A locator kept in a variable or built across lines.** heal replaces a locator written inline on the line that acts on it, such as `page.getByRole('button', { name: 'Sign in' }).click()`, including on a page object such as `this.page`.
- **A journey with no passing run.** heal compares against replay output in which the journey passed, read from `browser-journey-results.json` and the traffic beside it. By default it searches the workspace's results. Name another folder with `--baseline`, or replay the journey once while it passes. A journey that has never passed is compared with its newest run where only a value it checks was wrong, such as a total.

A replay's [failure bundle](../../proxymock/guides/replay-verdicts.md) for a journey that failed on a locator names the exact `proxymock journeys heal` command to run.

## Recover during the run

Heal fixes a journey after a run fails. Recovery keeps the run going instead: when an action's locator finds no element, a language model reads the page and suggests a replacement, and the journey carries on with it.

```bash
proxymock replay --in proxymock/recorded --browser e2e/journeys --browser-proxy http://localhost:4140 \
  --test-against localhost:5173 --browser-recover-model qwen3:14b --browser-recover-endpoint http://localhost:11434/v1
```

When a click, fill or other action has not found its element after 10 seconds, proxymock sends the model the action, the lost locator, the page's URL, the test's title and the page's accessibility tree. It tries the locators the model suggests, in order. The first that finds exactly one element and whose action works carries the journey on, and the journey's timeout grows by 90 seconds to make room for the model.

A recovered journey is held to the recording. With mocks answering the frontend, it passes only if every call it made was answered from the recording; a replacement that leads to a call the recording does not have, such as another order's details, fails the journey with those calls named. Without mocks, whether the recording has each call cannot be checked, and the recovery is reported as not checked.

A recovered journey must also keep to the [same product and quantity](#the-same-product-and-quantity), with or without mocks. After a replacement, each product or quantity the journey sends must be confirmed by one of these, checked in this order:

1. The value the journey declares with [`speedscale:protect`](./write-journeys.md#protect-what-a-journey-buys).
2. The newest run in the workspace's results in which the journey passed. A cluster or cloud replay has no such run to read.
3. What the journey sent before the replacement, such as the cart it filled before **Place order** was renamed.

When nothing confirms the value, the journey fails and says so, because a pass could mean it bought the wrong product. Its replacement is left out of the patch.

```text
  ✓ sign in and open an order (shop.spec.ts:3) 52.372s
      recovered click at shop.spec.ts:7: getByRole('button', { name: 'Sign in' }) -> getByRole('button', { name: 'Log in' }) (its calls matched the recording)
      recovered click at shop.spec.ts:8: getByRole('link', { name: 'Order #2' }) -> getByRole('link', { name: 'Notebook details' }) (its calls matched the recording)
Recovered locators as a patch: proxymock/results/replay-2026-12-01/journey-recover.diff
```

Each recovered step is in the results with the old and new locator. The replay output has them as `journey-recover.diff`, a patch for the journeys you apply with `git apply`, so the next run does not need the model. A recovery never changes an assertion: a failed `expect` still fails the journey.

| Flag | What it does |
| --- | --- |
| `--browser-recover-model <model>` | The model to ask, such as `qwen3:14b` or `claude-sonnet-5-5`. Turns recovery on. |
| `--browser-recover-provider <provider>` | `openai-compatible`, `openai`, `anthropic`, `bedrock` or `azure-openai`. The default is `openai-compatible` with `--browser-recover-endpoint`, else `bedrock`, which uses your AWS credentials. |
| `--browser-recover-endpoint <url>` | The API root of an OpenAI-compatible server, such as Ollama, vLLM or LM Studio. |
| `--browser-recover-api-key-env <name>` | The environment variable that holds the API key, for `openai`, `anthropic` and `azure-openai`. |

A run asks the model at most 10 times. The page's accessibility tree goes to the model you name, so pick one that may see your app's pages: a local model keeps it on your machine. What was typed into a password field, and the run's secrets, are masked before the tree is sent.

In a cluster or cloud replay, `--browser-recover` on `proxymock cluster replay start` or `proxymock cloud replay`, or `recover.enabled` in the [test config](../../reference/configuration/browser.md#recovery), asks your Speedscale tenant's configured model instead. A replay that runs without Speedscale cloud has no model to ask, and runs without recovery.

## In proxymock web

Open **Requests** and switch to the **Journeys** view. It first checks that node, `@playwright/test` and the proxymock binary are there, and says what to install when one is missing.

**Explore** takes the recording, a recorded session (by default the longest of a user who got a successful response), the frontend URL, a start path, a step limit and an optional API host. It runs as a job you can watch and cancel, and writes the journey to `proxymock/journeys`.

To give heal a passing run, turn on **Browser journeys** in the **Replay** tab with the journeys folder and the frontend URL. The report counts the journeys that passed and failed, and **See each journey** opens them in the **Journeys** view.

**Heal** takes the frontend URL and, optionally, the title of one journey. Each heal shows the failed step, every locator it tried and why, and the change as a diff. **Apply** writes one heal to its journey file, and refuses when the file changed since heal read it. The patch is also kept as `proxymock/journey-heal.diff`.

## In the dashboard

Explore, create and heal run in your cluster, in the same browser pod as a browser journeys replay, with every API call the frontend makes answered from the snapshot. Nothing reaches a real backend. The frontend must be reachable from the cluster, and the snapshot is a recording of the backend the frontend calls. Explore and heal need Speedscale v2.5.1552 or later in the cluster, and create needs v2.5.1698; on an older cluster the panel says so and **Replay** stays off. The responder answers the explore from the chosen user's calls only, picked as proxymock picks them, and a run whose browser never started is reported as an error, not as passed.

- **Explore.** Open a snapshot and choose **More actions → Inspect data → Browser journeys**, then **Explore journeys**. **Replay** opens with **Explore journeys** chosen under **Request variations and browser journeys**, which you can also pick for any snapshot. Set the start path, session, step limit and API host in the explore panel below it, and the frontend URL under **Choose where to send traffic**. The frontend is the only target: the recording answers its API calls, so there are no mocks to attach. The report's **Journeys** tab shows the steps the explorer found, the calls it could not reach and the journey it wrote. **Add to snapshot** keeps the journey with the snapshot.
- **Create.** In the same drawer, choose **Create journey**, or pick it under **Request variations and browser journeys**. Say what the user does and what the page shows when it worked, and set the frontend URL. A model then uses the frontend until it does that, as [`proxymock journeys create`](#write-a-journey-from-a-description) does, and the journey it writes runs once more on its own before you see it. See [Create a journey in the dashboard](#create-a-journey-in-the-dashboard).
- **Heal.** On a browser journeys report, a failed journey has a **Heal** button. Pick a report where the journey passed as the baseline, or paste the ID of one from another snapshot of the same app when the snapshot has no other report, and **Replay** opens a heal of that journey with the report's cluster, namespace and test settings, the baseline and journey in its heal panel. The heal report shows each heal and its diff, and **Apply to snapshot** changes the snapshot's journey file.

For an explore, a create or a heal, the replay's command panel prints `proxymock cloud pull snapshot` and the `proxymock journeys explore`, `proxymock journeys create` or `proxymock journeys heal` command with the same settings, to run against a frontend on your machine. `proxymock cloud pull snapshot` writes the snapshot's traffic to `proxymock/snapshot-<id>` and its journeys to `proxymock/snapshot-<id>/journeys`, so the heal and run commands point `--in` and `--browser` there.

The **Browser journeys** drawer on a snapshot lists its journey files and their content, and removes one. Its **Ways to add journeys** section, open when the snapshot has no journeys yet, lists Explore, Create and the proxymock commands that record, write or discover journeys and push them with a snapshot. Changing journeys is refused while the snapshot is locked, and each change is recorded in the snapshot's history.

### Create a journey in the dashboard

You need a snapshot of the backend the frontend calls, and a frontend the cluster can reach. The model is the one your Speedscale tenant has configured, so there is no key to enter. When the tenant has none, **Create journey** is disabled and says so.

1. Open the snapshot, choose **More actions → Inspect data → Browser journeys**, then **Create journey**.
2. Under **What the user does**, describe the journey, such as `Add a medium hoodie to the cart and place the order`. Under **What the page shows when it worked**, give the result to check, such as `The order confirmation with an order number`. For an AI chat or a search, say what a good answer must do, such as `The answer gives a limit of 30 days`.
3. To run the journey once for each case, choose **Attach a CSV of cases**. Its `Scenario` column names each row; [Check prices with a CSV](./scenarios.md#write-the-csv) describes the other columns. The file can be up to 256 KB.
4. If the journey signs in, open **Sign-in and other options** and add the password under **Sign-in secrets**, one `JOURNEY_<NAME>` per line, as a reference to a Kubernetes secret in the replay namespace: `JOURNEY_PASSWORD=${{secret:shop-login/password}}`. The model types it by name and never sees the value.
5. Set the frontend URL under **Choose where to send traffic**, then start the replay.

The report's **Journeys** tab lists the steps and checks in words. Before you choose **Add to snapshot**:

- **Remove** leaves a step or check out. A later step may need the page an earlier one opened, and at least one check has to stay.
- **Change** edits the text a check expects, or what an AI answer must do.
- **View code** shows the Playwright test that is saved.

When the journey checks an AI answer, the tab also shows what the app said and how your tenant's model judged it. An answer that misses a criterion does not keep you from adding the journey.

With a CSV, the tab also lists the rows whose amounts disagree with the page, and those the snapshot has no recorded calls for.

An edited journey has not run with your changes, so run it after you add it. Set the same sign-in secrets under **Browser run settings** when you do. If the model did not reach the goal, or the journey failed when it ran on its own, the tab shows the reason and the steps it tried, and there is nothing to add. Describe the goal more precisely, or add **Notes for the model**, and start it again.

Creating a journey against a live backend is a [proxymock command](#write-one-against-the-live-backend) only.

## From a coding agent

The proxymock MCP server's `browser_journeys` tool runs the same actions: `sessions`, `discover`, `create`, `explore` and `heal`. An agent sets `author` for discover, or `live` for create, only after you confirm the backend is one to test against, and `allow-writes` only after you agree to journeys that change data. heal returns the patch and never writes it, so the agent shows you the diff before anything changes.
