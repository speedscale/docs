---
title: Write journeys
description: "Write Playwright specs that Speedscale and proxymock can replay as browser journeys: file names, relative URLs, your Playwright config, named steps, recording a journey with proxymock, starting signed in with a storage state and fresh tokens, signing in as several users or a user per worker, and keeping journeys deterministic."
sidebar_position: 1
---

# Write journeys

A journey is an ordinary Playwright test. If your team already has Playwright specs for the frontend, they are journeys as they are. This page covers what a replay expects of them. Start with the user outcome each test must prove, then [set the replay's acceptance goals](./set-goals.md).

## A journey

Start with one outcome a user can observe. For checkout, the outcome is a confirmation heading after the click. A locator identifies the element to act on, and an assertion checks what the user should see. Playwright waits for the element to be actionable before clicking and retries assertions such as `toBeVisible()` until they pass or time out. [Playwright locators](https://playwright.dev/docs/locators) · [Writing tests](https://playwright.dev/docs/writing-tests)

```ts title="journeys/checkout.spec.ts"
import { test, expect } from '@playwright/test';

test('shopper checks out', async ({ page }) => {
  await page.goto('/');

  await test.step('add an item to the cart', async () => {
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
    await expect(page.getByTestId('cart-count')).toHaveText('1');
  });

  await test.step('check out', async () => {
    await page.getByRole('link', { name: 'Checkout' }).click();
    await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();
  });
});
```

## What a replay expects

- **Spec file names.** A replay runs files named `*.spec.*` or `*.test.*`, such as `checkout.spec.ts`, unless your Playwright config's projects match other files, such as a `*.setup.ts` login. Other source files in the folder (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts` and `.cts`), fixture data (`.json`, `.csv`, `.txt`, `.yml` and `.yaml`) and screenshot baselines (`.png`, `.jpg` and `.jpeg`) come along so specs can use them.
- **Relative URLs.** Open pages by path, such as `page.goto('/cart')`. The replay sets Playwright's base URL to the frontend you name, so the same spec runs against a laptop, a staging cluster or production.
- **Imports.** On your machine, specs run with the `@playwright/test` installed in or above the journeys folder, along with any other packages there. In a cluster the generator image provides `@playwright/test` and `@axe-core/playwright`, and no other npm packages are installed, so specs can import those two and their own files only.
- **Your Playwright config.** A `playwright.config.*` at the root of the journeys folder is honored: its projects, retries, `use` and `expect` settings apply. The replay sets the base URL, the proxy and a few other settings over it. See [Playwright config and run settings](./playwright-config.md).
- **Size.** A replay that carries journeys to a cluster packs at most 5 MB of source and data files, and at most 15 MB of screenshot baselines. `node_modules`, `test-results`, `playwright-report` and `.git` are left out.

Every browser runs headless. Without a config or run settings that say otherwise, each journey runs once in Chromium, and a trace and a screenshot are kept for each failed journey. Your config or the run can add browsers, devices, retries and video; see [Playwright config and run settings](./playwright-config.md). `test.only` fails the run, so a spec left focused while debugging cannot hide the others.

Service workers are blocked in the browser. A service worker would answer requests that neither the proxy nor the report can see.

## Name the steps

The report shows each journey as the steps Playwright reported, and credits every request the browser made to the latest action or `test.step` that began at or before it. Playwright actions such as `page.goto` and `locator.click` are named for you. Wrap a group of actions in `test.step` to give the calls they cause a name your team recognizes, such as `check out` in the example above.

A request that starts before the first step, such as a favicon fetched while the page opens, is counted for the journey but not for a step.

## Record a journey

Recording gives you two starting points. The generated spec describes the actions you took, while the traffic recording holds the responses those actions received. Review the spec for incidental clicks and give it assertions that would fail if the user-facing outcome changed. [Playwright codegen](https://playwright.dev/docs/codegen)

proxymock can write a journey for you while it records the frontend's API calls:

```bash
proxymock record --browser http://localhost:3000
```

A Chromium window opens on the URL, driven by Playwright's code generator. Click through the journey and close the window to stop. proxymock writes the spec as `journeys/recorded-<time>.spec.ts` inside the recording, with the frontend's own URLs rewritten as paths so it replays against any frontend. The API calls the frontend made are saved in the same recording, ready to answer the journey's calls during a replay.

`proxymock record --browser` needs `node` and `@playwright/test` with Chromium installed in or above the current directory. Set `SPEEDSCALE_PLAYWRIGHT_DIR` to a directory that has them to use another install.

Treat a recorded spec as a first draft. Add assertions for what the user should see, and wrap the actions in named steps.

With a recording of real users and no one to click, `proxymock journeys explore` finds the clicks for you. To have a model click instead, from a description of the journey, use `proxymock journeys create`, with `--live` to use the live backend and record its calls on the way. See [Explore and heal journeys](./explore-and-heal.md).

## Start signed in

Choose where login belongs in the test. To test the login screen, include its actions and assertions in the journey. To test a signed-in flow such as checkout, start with a saved session or a setup project, then focus the spec on the checkout outcome. Playwright gives each test its own browser context, which keeps browser-side cookies and storage isolated. Tests using the same account can still share server-side data. [Playwright authentication](https://playwright.dev/docs/auth) · [Browser context isolation](https://playwright.dev/docs/browser-contexts)

Most journeys start behind a login. Rather than typing a password in every spec, give the replay a storage state: the cookies and local storage every journey's browser starts with. A login setup project in your Playwright config also works; see [Your Playwright config](./playwright-config.md#your-playwright-config).

```json
"browser": {
  "enabled": true,
  "storageState": {
    "cookies": [
      {
        "name": "session",
        "value": "${{secret:shop-session/cookie}}",
        "domain": "shop.example.com",
        "secure": true,
        "httpOnly": true
      }
    ],
    "origins": [
      {
        "origin": "https://shop.example.com",
        "localStorage": { "featureFlags": "{\"newCheckout\":true}" }
      }
    ]
  }
}
```

Any value can be, or contain, a `${{secret:name/key}}` reference. In a cluster the operator mounts the named Kubernetes secrets into the replay and the generator fills the values in. On your machine the values come from [proxymock secrets](../../proxymock/guides/secrets.md). A cookie's path defaults to `/` and its SameSite to `Lax`.

### Fresh session tokens

A recorded session cookie expires. When your app accepts a token from an identity provider, mint one when the replay starts and put it in the storage state with `${{token:<name>}}`:

```json
"browser": {
  "enabled": true,
  "tokens": [
    {
      "name": "session",
      "fetch": {
        "type": "oauth_client_credentials",
        "config": {
          "tokenUrl": "https://login.example.com/oauth2/token",
          "clientId": "${{secret:shop-idp/client_id}}",
          "clientSecret": "${{secret:shop-idp/client_secret}}",
          "scope": "shop.read shop.write"
        }
      }
    }
  ],
  "storageState": {
    "origins": [
      {
        "origin": "https://shop.example.com",
        "localStorage": { "accessToken": "${{token:session}}" }
      }
    ]
  }
}
```

`fetch` takes a `token_fetch` or [`oauth_client_credentials`](../transformation/transforms/oauth_client_credentials.md) transform. Its `prefix` setting does not apply: `${{token:session}}` is replaced with the raw token. Each token is minted once, before the first journey starts, and is not refreshed during the run, so keep the run shorter than the token's lifetime.

## Sign in as several users

Apps with permissions need journeys that run as different users: an admin who approves and a viewer who cannot, or a seller and a buyer in one journey. Give each user a role. A role has its own storage state and tokens, and signs in the Playwright projects it names:

```json
"browser": {
  "enabled": true,
  "roles": [
    {
      "name": "admin",
      "projects": ["admin"],
      "storageState": {
        "cookies": [{ "name": "session", "value": "${{secret:shop-admin/cookie}}", "domain": "shop.example.com" }]
      }
    },
    {
      "name": "viewer",
      "projects": ["viewer"],
      "storageState": {
        "cookies": [{ "name": "session", "value": "${{secret:shop-viewer/cookie}}", "domain": "shop.example.com" }]
      }
    }
  ]
}
```

Here the journeys' Playwright config has an `admin` and a `viewer` project, each matching its own specs with `testMatch`. A role's tokens work like shared ones, and in the role's storage state a role token wins over a shared token of the same name. The top-level `storageState` stays the sign-in of every project no role names.

A role is also written to `playwright/.auth/<name>.json` in the run's copy of the journeys, the file Playwright's [authentication guide](https://playwright.dev/docs/auth) saves logins to. Specs written from that guide load roles unchanged, without naming projects:

```ts
test.use({ storageState: 'playwright/.auth/admin.json' });

test('admin approves what the viewer requested', async ({ page, browser }) => {
  const viewer = await browser.newContext({ storageState: 'playwright/.auth/viewer.json' });
  // ... the viewer requests, then the admin approves on page
  await viewer.close();
});
```

Set a role's `file` when your specs use another path. A login setup project that saves the same file runs first and overwrites the role, so drop that dependency when a role replaces it.

The results name the role each journey signed in as, such as `as admin and viewer`, so a journey that failed as the wrong user shows it.

### One user per worker

Journeys that run in parallel as one account collide: two journeys fill the same cart, edit the same draft or share a rate limit. Give the role `identities`, one user each, and every worker signs in as its own:

```json
"roles": [
  {
    "name": "buyer",
    "projects": ["chromium"],
    "identities": [
      { "storageState": { "cookies": [{ "name": "session", "value": "${{secret:shop-buyers/buyer1}}", "domain": "shop.example.com" }] } },
      { "storageState": { "cookies": [{ "name": "session", "value": "${{secret:shop-buyers/buyer2}}", "domain": "shop.example.com" }] } }
    ]
  }
]
```

Worker N signs in as identity N modulo the count, wherever the role applies: a project it names, `test.use` or `browser.newContext` with its file. Have at least as many identities as workers, or two workers share one. Each identity can have `tokens` of its own, which win over the role's. The results name the identity, such as `as buyer #2`.

Every field is in the [browser configuration reference](../../reference/configuration/browser.md#roles).

## Sign in through the login page

When no storage state or token will do, sign in the way a user does. A login setup project types a username and password into your sign-in page and saves the session for the other projects, as in Playwright's [authentication guide](https://playwright.dev/docs/auth). The replay runs setup projects first; see [Your Playwright config](./playwright-config.md#your-playwright-config). Give it the credentials as variables with `env`, so they stay out of the specs:

```json
"browser": {
  "enabled": true,
  "env": {
    "SHOP_USER": "ops@shop.example.com",
    "SHOP_PASSWORD": "${{secret:shop-login/password}}",
    "SHOP_CODE": "${{totp:shop-login/authenticator_key}}"
  }
}
```

```ts title="journeys/auth.setup.ts"
import { test as setup, expect } from '@playwright/test';

setup('sign in', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(process.env.SHOP_USER!);
  await page.getByLabel('Password').fill(process.env.SHOP_PASSWORD!);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Code').fill(process.env.SHOP_CODE!);
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
  await page.context().storageState({ path: 'playwright/.auth/user.json' });
});
```

```ts title="journeys/playwright.config.ts"
import { defineConfig } from '@playwright/test';

export default defineConfig({
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'chromium', use: { storageState: 'playwright/.auth/user.json' }, dependencies: ['setup'] },
  ],
});
```

Variables are set for Playwright, its `globalSetup` and every journey. A value can be or contain `${{secret:name/key}}` and `${{token:<name>}}` references, as in a storage state. Names starting with `SPEEDSCALE_`, `PLAYWRIGHT_` or `PW_` are reserved.

Values that come from a secret or a token are replaced with `[redacted]` in the results. Playwright names a fill step after the text it typed, and the login request is recorded with the rest of the journey's traffic, so without this the password would show in both. A trace of a failed setup project still shows what it typed; set `use: { trace: 'off' }` on the setup project to keep it out of the report.

### Authenticator codes

A time-based one-time password (TOTP) is a short-lived code derived from the account's shared authenticator key and the current time. The replay generates a fresh code for the test login from the key you supply. [TOTP specification](https://datatracker.ietf.org/doc/html/rfc6238)

For an account protected by an authenticator app, `${{totp:name/key}}` makes a variable hold a current code, as `SHOP_CODE` does above. The secret is the authenticator key: the text a site shows beside its QR code when you add an authenticator, or the `otpauth://` URI the QR code holds, which also sets the code's digits, period and algorithm. The reference must be the whole value.

The code is set again before every journey and is valid for at least 5 more seconds: when the current code is about to expire, the journey waits for the next one. `globalSetup` gets the code that was current when the run started.

To run the same setup project on your machine, set the variables yourself, with a tool such as `oathtool` for the code:

```bash
SHOP_CODE=$(oathtool --totp -b "$SHOP_AUTHENTICATOR_KEY") npx playwright test
```

### Codes and links sent by email

For an app that emails a sign-in code, a magic link or a sign-up confirmation, name the mailbox those emails arrive in. The replay reads it for the journey. This needs proxymock newer than v2.5.1702 and, for a cluster replay, a Speedscale operator newer than that too.

```json
"browser": {
  "enabled": true,
  "inboxes": [
    {
      "name": "SHOP_MAIL",
      "address": "qa@shop.example.com",
      "unique": true,
      "imap": {
        "server": "imap.example.com",
        "username": "qa@shop.example.com",
        "password": "${{secret:qa-mail/password}}"
      }
    }
  ]
}
```

Every journey then gets two variables: `SHOP_MAIL_ADDRESS`, the address to type, and `SHOP_MAIL_URL`, which answers with the next email sent to it:

```ts title="journeys/sign-in.spec.ts"
import { test, expect } from '@playwright/test';

test('signs in with an emailed code', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(process.env.SHOP_MAIL_ADDRESS!);
  await page.getByRole('button', { name: 'Send code' }).click();

  const mail = await (await fetch(process.env.SHOP_MAIL_URL!)).json();
  await page.getByLabel('Code').fill(mail.code);
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
});
```

For a link, open it with `await page.goto(mail.link)`. The email also has `subject`, `from`, `text` and `links`, every link in it. When the app sends more than one email, pick one by words in its subject: `process.env.SHOP_MAIL_URL + '?subject=confirm'`. Use Node's `fetch` as above, not Playwright's `request`, which goes through the replay's proxy.

The request waits until the email arrives, up to 60 seconds unless you set `timeout`, and that wait is added to the journey's own time limit. A journey only gets emails that arrived after it started, and each email once. When none arrives, or the mailbox refuses the sign-in, the journey's error says so.

`unique` gives every journey an address of its own, such as `qa+3f9a1c07@shop.example.com`. Set it for sign-ups, which need a new address each time, and whenever journeys run at the same time, so one never reads another's code. Your mail server must deliver plus addresses to the mailbox, as Gmail and most others do, and your app must accept them.

The mailbox can be:

- **Any mailbox with IMAP and a password.** Gmail needs an [app password](https://support.google.com/accounts/answer/185833). Mailboxes that only accept OAuth, such as Microsoft 365, are not supported. Emails are not marked as read, moved or deleted.
- **A [Mailpit](https://mailpit.axllent.org) test mail server** your test environment sends its email to. Set `"mailpit": { "url": "http://mailpit:8025" }` instead of `imap`.

Use a mailbox made for tests: the replay can read everything in it. The machine or pod that runs the journeys must be able to reach the mail server. In a cluster replay, `${{secret:qa-mail/password}}` reads the `password` key of the Kubernetes Secret `qa-mail` in the namespace the replay runs in. Codes sent by SMS are not supported.

If the wrong number is picked from an email, set `codePattern` to a regular expression for the code, such as `"Code: (\\d{6})"`.

An [isolation test](./isolation-test.md#sign-in) opens no mailbox: it answers with the emails its recording run read.

To run the same journey on your machine without a replay, set both variables yourself, with the URL of anything that answers with the same JSON.

### Single sign-on

A login through your identity provider is a setup project too: it follows the redirect to the provider's page, signs in there and comes back with the session. Two things to check:

- With mocks on, the setup project's requests go through the proxy like any journey's, so a sign-in page the recording has is answered from it. To sign in against the real provider, list its host in `proxyBypass`.
- Providers that detect automation or require a managed device, such as Conditional Access policies, can block a headless browser. Use a test user or test tenant those policies exempt.

### Passkeys

A passkey signs a challenge for the site where it was registered. The site verifies that signature using the registered public key. In a test, Playwright's virtual authenticator can provide a credential for that site without a physical authenticator. [Web Authentication on MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API)

For a site that signs in with a passkey, put the passkey in a storage state. Playwright's virtual authenticator answers the site's passkey prompt with it:

```json
"storageState": {
  "passkeys": [
    {
      "rpId": "shop.example.com",
      "id": "hrqFB4WInB84IjbCD9t5bQ",
      "userHandle": "T4y1-94EozAH6JYu67clKA",
      "publicKey": "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE...",
      "privateKey": "${{secret:shop-passkey/private_key}}"
    }
  ]
}
```

Use a passkey registered for a test user. To get one, have a setup test register it through your site with the virtual authenticator installed (`context.credentials.install()`), then print what `context.credentials.get()` returns: it has these fields. A role or identity can have passkeys of its own in its storage state. Passkeys need `@playwright/test` 1.61 or later in the journeys.

## Protect what a journey buys

A journey can carry rules of its own, as [Playwright annotations](https://playwright.dev/docs/test-annotations). Playwright ignores them, so the journey still runs on its own.

```ts
test('buys a hoodie', {
  annotation: [
    { type: 'speedscale:protect', description: 'productId=kube-hoodie' },
    { type: 'speedscale:protect', description: 'color' },
    { type: 'speedscale:require', description: 'POST /orders' },
    { type: 'speedscale:dismiss', description: 'role=button[name="Accept all"]' },
  ],
}, async ({ page }) => {
  // ...
});
```

| Annotation | What it does |
| --- | --- |
| `speedscale:protect` | Names a request field that [heal](./explore-and-heal.md#the-same-product-and-quantity) and [recovery](./explore-and-heal.md#recover-during-the-run) must not change, besides SKU, product ID, variant ID and quantity. With `=value`, the field must have that value. |
| `speedscale:require` | Names a call every run must make. A run that passes without making it fails. `*` stands for one path segment, as in `GET /orders/*`. |
| `speedscale:dismiss` | The [selector](https://playwright.dev/docs/other-locators) of a button that closes a known banner. When the banner blocks an action, the journey clicks the button and carries on, and the results list each dismissal. |
| `speedscale:popups` | With the value `keep`, leaves open the [pop-ups the journey does not name](#pop-ups-a-journey-does-not-name). |
| `speedscale:substitute` | Allows [another item](#items-that-are-out-of-stock) when the journey's own is out of stock. |

Give each rule its own annotation.

## Pop-ups a journey does not name

A newsletter offer or a survey can open over the page at any time. When one covers the element an action needs, the replay closes it and the action goes on. The results name the pop-up and the button that closed it.

Only a control that declines or closes is used, such as **No thanks**, **Reject all** or a close icon. A pop-up stays open, and the journey fails naming it and why, when:

- its only controls accept something, such as **I agree**, **Allow** or **Buy now**
- it asks for a password or a card
- its text speaks of accepting something, no button declines it, and accepting is not tied to signing up or to another button
- it asks a question, with a **Cancel** button or as an alert dialog

Add a step that answers such a pop-up, or name its button with `speedscale:dismiss`, which clicks that button whatever it accepts.

A dialog the journey has clicked or typed in is part of the journey and is never closed. To test a pop-up that opens on its own, set `speedscale:popups` to `keep`. A browser's own `alert`, `confirm` and `prompt` dialogs are left to Playwright, which [dismisses them](https://playwright.dev/docs/dialogs) unless the journey handles them.

Pop-ups are closed only when Speedscale runs the journeys. Under plain `npx playwright test`, a pop-up that covers an element still makes the action time out.

## Items that are out of stock

When a journey fails and the page says the item it needed is out of stock, the error says so, with the page's own words:

```
Error: Blue mug is out of stock: the page says "Sold out" (https://shop.example.com/products/mug)
```

To let the journey use another item instead, list what changes in the spec:

```ts
test('buys a mug', {
  annotation: [
    {
      type: 'speedscale:substitute',
      description: 'Blue mug => Green mug; /products/mug => /products/green-mug; $16.00 => $18.00',
    },
  ],
}, async ({ page }) => {
  // ...
});
```

The journey then runs once more with those words replaced in its spec file. Include every word that differs, such as the name, the URL and the expected price. Add a second annotation to allow a second item, tried when the first is out of stock too.

The journey passes when that attempt passes, and the results name both items. Without the annotation, a journey never switches to another item.

Two limits apply:

- Only the text of the spec file changes. Items that come from a [CSV](./scenarios.md) or a helper file are not replaced.
- With mocks on, the recording must hold the substitute's calls too, or the second attempt fails on the missing ones.

## Answers that change every time

An AI assistant or a search rarely gives the same text twice. Attach the answer with criteria in plain English, and a model judges it after the run. See [Check AI chat and search answers](./check-ai-answers.md).

## Keep journeys deterministic

Third-party scripts such as analytics, chat widgets and error reporters make journeys slow and flaky, and their calls are rarely in a recording. Block them in the browser:

```bash
proxymock replay --browser ./journeys --browser-block '**/*.hotjar.com/**' --browser-block '**/www.googletagmanager.com/**' ...
```

In a test config, list the same globs in `blockPatterns`. A blocked request is aborted before it leaves the browser.
