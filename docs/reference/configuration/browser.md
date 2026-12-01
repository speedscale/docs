---
description: "Reference for the generator.browser section of a Speedscale test config, which runs Playwright browser journeys instead of recorded requests: journeys, base URL, workers, proxy and responder settings, blocked URLs, timeout, storage state, tokens, roles, and the run settings that choose browsers, devices, projects, retries, video, shards and emulation."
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
| `proxy` | string | none | Send the browser's traffic through this HTTP proxy instead, such as `proxymock mock` at `http://localhost:4140`. Wins over `responderProxy`. |
| `proxyBypass` | list of strings | none | Hosts that skip `proxy`, in Playwright's bypass format. |
| `ignoreHttpsErrors` | boolean | `false` | Accept any TLS certificate, needed when a proxy intercepts HTTPS. |
| `blockPatterns` | list of strings | none | URL globs aborted in the browser, for analytics, chat and error-reporting scripts that make journeys nondeterministic. |
| `storageState` | object | none | Cookies and local storage every journey starts with. See [Storage state](#storage-state). |
| `tokens` | list | none | Tokens minted once before the journeys start, for `${{token:<name>}}` in the storage state. See [Tokens](#tokens). |
| `roles` | list | none | Named sign-ins for journeys that run as different users, each applied to the Playwright projects it names. `storageState` stays the sign-in of every other project. See [Roles](#roles). |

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

In a cluster the operator mounts the Kubernetes secrets the references name, and the generator fills the values in before the first journey starts. It writes the resolved state to a file only it can read and removes it after the run.

## Tokens

| Field | Description |
|---|---|
| `tokens[].name` | The name `${{token:<name>}}` refers to. |
| `tokens[].fetch` | A `token_fetch` or [`oauth_client_credentials`](../../guides/transformation/transforms/oauth_client_credentials.md) transform, as `{ "type": ..., "config": { ... } }`. Values can reference `${{secret:name/key}}`. Its `prefix` setting does not apply. |

Each token is minted once, before the first journey starts, and is not refreshed during the run. [Start signed in](../../guides/browser-journeys/write-journeys.md#start-signed-in) has a worked example.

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

## Goals

A journey replay reports the `browserJourneyPassPct` metric, web vitals metrics such as `browserLcpP95` and, when it scans, accessibility metrics such as `browserA11yCriticalCount`, which [goals](./goals.md) can use. [Read the results](../../guides/browser-journeys/read-results.md#goals) lists them all.
