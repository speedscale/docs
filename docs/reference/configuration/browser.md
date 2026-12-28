---
description: "Reference for the generator.browser section of a Speedscale test config, which runs Playwright browser journeys instead of recorded requests: journeys, base URL, workers, proxy and responder settings, blocked URLs, timeout, storage state and passkeys, tokens, roles, variables, authenticator codes and emailed codes, and the run settings that choose browsers, devices, projects, retries, video, shards and emulation."
sidebar_position: 5
---

# Browser

The `generator.browser` section turns a replay into a browser journey replay: the generator runs Playwright specs in a headless browser instead of sending recorded requests. A `playwright.config.*` at the root of the journeys is honored, and the [run settings](#run-settings) below override it for the run. [Browser Journeys](../../guides/browser-journeys/index.md) explains how to write, run and read them.

`proxymock replay --browser`, `proxymock cluster replay start --browser` and the dashboard's replay launcher fill this section in for you. Set it yourself to run journeys from your own test config.

```json
{
  "generator": {
    "browser": {
      "enabled": true,
      "baseUrl": "http://shop-frontend.web:80",
      "responderProxy": true,
      "workers": 2,
      "journeyTimeout": "60s",
      "blockPatterns": ["**/www.googletagmanager.com/**"],
      "storageState": {
        "cookies": [
          { "name": "session", "value": "${{secret:shop-session/cookie}}", "domain": "shop-frontend.web" }
        ]
      }
    }
  }
}
```

## Fields

| Field | Type | Default | Description |
|---|---|---|---|
| `enabled` | boolean | `false` | Run browser journeys instead of the recorded requests. |
| `journeysDir` | string | none | A folder of Playwright specs on the generator's filesystem. Its `node_modules`, when present, supplies the journeys' dependencies and the `@playwright/test` version they run with. `proxymock replay --browser` sets it. |
| `journeyFiles` | map of string to string | none | Spec files carried in the config, keyed by path relative to the journeys root, for a generator that cannot read the author's files. Merged over `journeysDir` when both are set. Without either, the journeys stored with the snapshot run. |
| `baseUrl` | string | the replay's default target | The frontend URL relative URLs in the journeys resolve against. |
| `workers` | integer | the journeys' config, else `1` | How many journeys run at once, each in its own browser context. |
| `journeyTimeout` | duration | Playwright's default (30 seconds) | The longest one journey may run, such as `"60s"`. |
| `responderProxy` | boolean | `false` | Send the browser's traffic through a responder running beside it, which answers the calls the recording has and passes every other host through. In a cluster the operator adds the responder to the generator pod. See [Mocks and real APIs](../../guides/browser-journeys/mocks-and-real-apis.md). |
| `observeRealApis` | boolean | `false` | With `responderProxy`, send every call to the real API instead of answering from the recording, and compare each answer with the recorded call it matches. |
| `isolation` | object | none | Run the journeys as an isolation test: pin the browser's clock and randomness to the recording's and fail every call the recording does not answer. See [Isolation](#isolation). |
| `proxy` | string | none | Send the browser's traffic through this HTTP proxy instead, such as `proxymock mock` at `http://localhost:4140`. Wins over `responderProxy`. |
| `proxyBypass` | list of strings | none | Hosts that skip `proxy` or the responder, in Playwright's bypass format, such as an identity provider a login setup project signs in at. |
| `ignoreHttpsErrors` | boolean | `false` | Accept any TLS certificate, needed when a proxy intercepts HTTPS. |
| `blockPatterns` | list of strings | none | URL globs aborted in the browser, for analytics, chat and error-reporting scripts that make journeys nondeterministic. |
| `storageState` | object | none | Cookies and local storage every journey starts with. See [Storage state](#storage-state). |
| `tokens` | list | none | Tokens minted once before the journeys start, for `${{token:<name>}}` in the storage state. See [Tokens](#tokens). |
| `roles` | list | none | Named sign-ins for journeys that run as different users, each applied to the Playwright projects it names. `storageState` stays the sign-in of every other project. See [Roles](#roles). |
| `env` | map of string to string | none | Environment variables for Playwright, `globalSetup` and every journey, such as the username and password a login setup project types. See [Variables](#variables). |
| `inboxes` | list | none | Mailboxes the journeys read sign-in codes and links from. See [Inboxes](#inboxes). |
| `recover` | object | none | Let a step whose locator lost its element carry on with a replacement a model suggests. See [Recovery](#recovery). |
| `pageReview` | object | none | Look for mistakes in the content of every page the journeys open. See [Page review](#page-review). |

A journey replay normally runs with `cluster.replayMode` set to `generator-only`: the responder it needs runs inside the generator pod, so a separate responder deployment has nothing to answer.

## Run settings

These fields override the journeys' own `playwright.config` for the run. Unset fields leave the config's setting. Each one except `updateSnapshots` has a matching flag on `proxymock replay` and `proxymock cluster replay start`; [Playwright config and run settings](../../guides/browser-journeys/playwright-config.md) explains them with examples.

| Field | Type | Default | Description |
|---|---|---|---|
| `browsers` | list of strings | the config's projects | Run every journey in each browser: `chromium`, `firefox`, `webkit`, or a branded `chrome` or `msedge` installed on the machine (not available in a cluster). Replaces the config's projects with one per browser and device, keeping projects they depend on, such as a login setup project. |
| `devices` | list of strings | none | Run every journey on each Playwright device, such as `"iPhone 15"` or `"Pixel 7"`: its viewport, user agent, touch and default browser. |
| `projects` | list of strings | all | Run only these projects of the journeys' config, with the projects they depend on. |
| `retries` | integer | the config's, else `0` | Retry a failed journey up to this many times. A journey that passes on a retry is reported flaky and counts as passed. |
| `failOnFlaky` | boolean | `false` | Count a journey that passed only on a retry as failed. |
| `video` | string | the config's, else `off` | Playwright's video mode: `off`, `on`, `retain-on-failure` or `on-first-retry`. |
| `shardIndex`, `shardTotal` | integer | none | Run share `shardIndex` of `shardTotal` of the journeys, counting from 1, to split them across CI jobs. |
| `shards` | integer | 1 | Run the journeys in this many generator pods at once, each one shard, merged into one report. Needs a replay whose report Speedscale cloud keeps; cannot be combined with `shardIndex`. |
| `emulation` | object | none | Browser settings for every journey. See [Emulation](#emulation). |
| `accessibility` | object | none | Scan every page each journey shows for accessibility violations. See [Accessibility](#accessibility). |
| `updateSnapshots` | string | none | With `journeysDir`, write the screenshot and ARIA baselines the run produced back into it: `missing`, `changed` or `all`. `proxymock replay --browser-update-snapshots` sets it. Journeys stored with a snapshot are never changed this way. |

### Emulation

| Field | Description |
|---|---|
| `emulation.viewportWidth`, `emulation.viewportHeight` | The viewport in pixels. |
| `emulation.locale` | A locale such as `de-DE`. |
| `emulation.timezoneId` | A time zone such as `Europe/Berlin`. |
| `emulation.colorScheme` | `light`, `dark` or `no-preference`. |
| `emulation.permissions` | Browser permissions granted up front, such as `geolocation`. |
| `emulation.geolocation.latitude`, `emulation.geolocation.longitude` | The browser's location. |

### Accessibility

| Field | Description |
|---|---|
| `accessibility.scan` | Scan every page with axe-core, on each page load and when the journey ends. |
| `accessibility.tags` | axe rule tags to run, such as `wcag2aa` or `best-practice`. The default is `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa`. |
| `accessibility.disableRules` | axe rule ids to leave out, such as `color-contrast`. |
| `accessibility.failImpact` | Fail a journey that has a violation of at least this impact: `minor`, `moderate`, `serious` or `critical`. Without it, violations are reported and only [goals](#goals) can fail the replay. |

## Storage state

| Field | Description |
|---|---|
| `cookies[].name`, `cookies[].value` | The cookie. The value can be or contain a `${{secret:name/key}}` or `${{token:<name>}}` reference. |
| `cookies[].domain` | The cookie's domain, such as `shop.example.com` or `.example.com`. |
| `cookies[].path` | Defaults to `/`. |
| `cookies[].httpOnly`, `cookies[].secure` | The cookie's flags. |
| `cookies[].sameSite` | `Strict`, `Lax` or `None`. Defaults to `Lax`. |
| `origins[].origin` | `scheme://host[:port]`, such as `https://shop.example.com`. |
| `origins[].localStorage` | Local storage keys and values for that origin. Values can contain references like cookie values. |
| `passkeys[].rpId` | The relying party id of a passkey, usually the site's domain. |
| `passkeys[].id`, `passkeys[].userHandle` | The base64url credential id and user handle. |
| `passkeys[].privateKey`, `passkeys[].publicKey` | The base64url PKCS#8 private key and SPKI public key. Every passkey field can be or contain a `${{secret:name/key}}` reference, and the private key should be one. |

Passkeys are loaded into Playwright's virtual WebAuthn authenticator, which answers the site's passkey prompts with them. They need `@playwright/test` 1.61 or later.

In a cluster the operator mounts the Kubernetes secrets the references name, and the generator fills the values in before the first journey starts. It writes the resolved state to a file only it can read and removes it after the run.

## Tokens

| Field | Description |
|---|---|
| `tokens[].name` | The name `${{token:<name>}}` refers to. |
| `tokens[].fetch` | A `token_fetch` or [`oauth_client_credentials`](../../guides/transformation/transforms/oauth_client_credentials.md) transform, as `{ "type": ..., "config": { ... } }`. Values can reference `${{secret:name/key}}`. Its `prefix` setting does not apply. |

Each token is minted once, before the first journey starts, and is not refreshed during the run. [Start signed in](../../guides/browser-journeys/write-journeys.md#start-signed-in) has a worked example.

## Variables

`env` maps a variable name to its value. A value can be or contain a `${{secret:name/key}}` or `${{token:<name>}}` reference. A value that is a `${{totp:name/key}}` reference holds an authenticator code instead: the secret is the authenticator key, in base32 or as an `otpauth://` URI, and the code is set again before every journey with at least 5 seconds left to use it. Names starting with `SPEEDSCALE_`, `PLAYWRIGHT_` or `PW_`, and `PATH`, `HOME`, `NODE_OPTIONS`, `NODE_PATH` and `FORCE_COLOR`, are reserved.

Values that come from a secret or a token are replaced with `[redacted]` in the journeys' steps, errors and recorded requests. The authenticator keys are written to a file only the generator can read and removed after the run. [Sign in through the login page](../../guides/browser-journeys/write-journeys.md#sign-in-through-the-login-page) has a worked example.

## Inboxes

| Field | Description |
|---|---|
| `inboxes[].name` | Names the two variables every journey gets: `SHOP_MAIL` sets `SHOP_MAIL_ADDRESS` and `SHOP_MAIL_URL`. The same names are reserved as for `env`. |
| `inboxes[].address` | Where the app sends the email. |
| `inboxes[].unique` | Give every attempt at a journey an address of its own by adding a tag, such as `qa+3f9a1c07@shop.example.com`. Defaults to `false`. |
| `inboxes[].imap` | The mailbox, read over IMAP: `server` (a host, with a port when it is not the usual one), `username`, `password`, `folder` (default `INBOX`) and `security` (`tls`, the default, `starttls`, or `none`). |
| `inboxes[].mailpit` | A Mailpit test mail server instead: `url`, and `username` and `password` when it asks for them. |
| `inboxes[].timeout` | How long a journey waits for an email, such as `"90s"`. Defaults to 60 seconds. Added to every journey's own timeout. |
| `inboxes[].codePattern` | A regular expression that finds the code, when the built-in rules pick the wrong one. Its first group, or else the whole match, is the code. |

A username or password can be or contain a `${{secret:name/key}}` reference. A GET of the inbox's URL answers with the next email as JSON: `code`, `link`, `links`, `subject`, `from` and `text`. Add `?subject=` with words of the subject to pick one email of several. Emailed codes and links are not redacted from the results; a code works once and for a few minutes. [Codes and links sent by email](../../guides/browser-journeys/write-journeys.md#codes-and-links-sent-by-email) has a worked example.

## Recovery

| Field | Description |
|---|---|
| `recover.enabled` | When an action's locator finds no element, send the page's accessibility tree to a model and carry on with the first suggested locator that finds exactly one element. A recovered journey passes only if every call it makes is answered from the recording and any product or quantity it then sends is confirmed. |
| `recover.maxSuggestions` | The most model calls in one run. Defaults to 10. |

`proxymock replay` asks the model its `--browser-recover-model` flag names. A cluster or cloud replay asks your Speedscale tenant's configured model; a replay without Speedscale cloud runs without recovery. Each journey's results list its recovered steps with the old and new locator. [Recover during the run](../../guides/browser-journeys/explore-and-heal.md#recover-during-the-run) explains the rules.

## Page review

| Field | Description |
|---|---|
| `pageReview.enabled` | Check every page the journeys open for raw template text, covered text, broken images and mixed currencies, and send each page's screenshot, text and API responses to a model that looks for typos, wrong amounts and other mistakes. |
| `pageReview.failConfidence` | Fail a journey that has a new finding of at least this confidence: `high`, `medium` or `low`. Without it, findings are reported and only [goals](#goals) can fail the replay. |
| `pageReview.required` | Fail a journey when the model did not review one of its pages. |
| `pageReview.maxPages` | The most pages the model is asked about in one run. Defaults to 50. |
| `pageReview.maxTime` | The most time spent asking the model in one run, such as `"300s"`. Defaults to 5 minutes. |
| `pageReview.notes` | Notes that tell the model what is intended, such as `"product pictures are emoji"`. |

`proxymock replay` asks the model its `--browser-review-model` flag names. A cluster or cloud replay asks your Speedscale tenant's configured model, which must read images. Without a model, the checks that need none still run, and each page is reported as not reviewed. [Review page content](../../guides/browser-journeys/page-review.md) explains the findings, what is sent to the model and how to accept a finding.

## Roles

| Field | Description |
|---|---|
| `roles[].name` | The role's name: letters, digits, `-` and `_`. The report names the role each journey signed in as. |
| `roles[].storageState` | The role's cookies and local storage, in the same form as [Storage state](#storage-state). |
| `roles[].tokens` | Tokens minted for this role, in the same form as [Tokens](#tokens). In the role's storage state, `${{token:<name>}}` finds a role token before a shared one of the same name. |
| `roles[].projects` | Playwright projects that start signed in as this role, by name: the journeys' own projects, or the ones `browsers` and `devices` generate, such as `webkit` or `iPhone 15`. A name the run has no project for fails the run. Two roles cannot name the same project. |
| `roles[].file` | Where the role's storage state is written in the run's copy of the journeys, relative to the journeys root. Defaults to `playwright/.auth/<name>.json`, where Playwright's authentication guide saves logins, so a project's `storageState`, `test.use({ storageState })` or `browser.newContext({ storageState })` that names this file loads the role. |
| `roles[].identities` | A user per parallel worker, each with its own `storageState` and `tokens`. Worker N signs in as identity N modulo the count wherever the role applies. With identities set, the role's own `storageState` is not used. |

Every role and identity is resolved and its tokens minted before the first journey starts. Each sign-in is written to a file only the generator can read and removed after the run. [Sign in as several users](../../guides/browser-journeys/write-journeys.md#sign-in-as-several-users) has worked examples.

## Isolation

`isolation` makes a journey replay an [isolation test](../../guides/browser-journeys/isolation-test.md) of the frontend. `proxymock journeys record` writes it, with the time and seed its recording run used.

```json
{
  "generator": {
    "browser": {
      "enabled": true,
      "responderProxy": true,
      "isolation": {
        "enabled": true,
        "clockTime": "2026-12-02T15:04:05Z",
        "randomSeed": "5f1c2a9e0b7d4c33",
        "recordedBaseUrl": "http://localhost:5173"
      }
    }
  }
}
```

| Field | Type | Default | Description |
|---|---|---|---|
| `enabled` | boolean | `false` | Fail closed. A call the recording cannot answer gets an error instead of reaching a real host, and fails the journey that made it. Same-origin event streams and WebSockets are refused, except a dev server's hot reload socket and the paths in `frontendSockets`. A request whose body differs from a recorded one only in times within 5 minutes is answered by it. In a cluster, the browser's responder answers every host itself, one the recording does not have included, and passes nothing through whatever `responder.passthroughMode` says. `proxymock replay` starts a mock server on the recording that passes nothing through when no `proxy` is set. |
| `clockTime` | timestamp | none | The time the browser's `Date` reports when each journey starts. Unset leaves the real clock. |
| `clockRunning` | boolean | `false` | Let the clock run on from `clockTime` instead of staying at it, which most apps need. Times in requests then differ from the recording's by a few seconds; with `enabled`, the mock counts times within 5 minutes of the recorded ones as equal. `proxymock journeys record` sets it unless `--clock-fixed`. |
| `randomSeed` | string | none | Makes `Math.random`, `crypto.randomUUID` and `crypto.getRandomValues` in the page return the same sequence on every page load. |
| `frontendSockets` | list of strings | none | Paths of same-origin WebSockets that belong to the frontend, such as webpack-dev-server's `/ws`, which `enabled` connects to the frontend instead of refusing. Vite's, Next.js's, the Angular CLI's and sockjs-node's reload sockets are recognized without being listed. |
| `frontendPaths` | list of strings | none | Paths of files the frontend serves itself, such as `/locales/`, which the page's same-origin fetches load from the frontend instead of the recording. A path matches whole segments: `/locales` matches `/locales/en.json`, not `/localesx`. These calls never reach the mocks, so never list an API path. `proxymock journeys record` writes the paths its recording shows are static files. |
| `inboxes` | list | none | The emails each journey read from its [inboxes](#inboxes) while it was recorded. With `enabled`, journeys get these and no mailbox is opened. `proxymock journeys record` writes them. |
| `recordedBaseUrl` | string | none | The frontend the recording was made against. The page's calls to its own origin are sent as if to it, and it is the base URL when the replay names none. |

`proxymock replay` and `proxymock cluster replay start` set the same fields for one run with `--browser-isolated`, `--browser-clock`, `--browser-clock-running`, `--browser-random-seed` and `--browser-recorded-url`.

## Goals

Start with [Set browser test goals](../../guides/browser-journeys/set-goals.md) to choose acceptance criteria, configure them in the UI and reuse them from the CLI.

A journey replay reports the `browserJourneyPassPct` and `browserMockMissCount` metrics, web vitals metrics such as `browserLcpP95`, `browserInpP95` and `browserTtiP95` and, when it scans, accessibility metrics such as `browserA11yCriticalCount` or, when it reviews its pages, page review metrics such as `browserReviewNewHighCount`, which [goals](./goals.md) can use. [Read the results](../../guides/browser-journeys/read-results.md#goals) lists them all. A goal can hold a vital to a fixed limit or to the previous release; see [Compare with the previous release](../../guides/browser-journeys/read-results.md#compare-with-the-previous-release).
