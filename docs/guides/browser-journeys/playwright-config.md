---
title: Playwright config and run settings
description: "How a browser journey replay uses the playwright.config at the root of your journeys, which settings the replay overrides, and the run settings that choose browsers and devices, retries and flaky journeys, video, sharding across CI jobs and emulation. Also covers screenshot and ARIA baselines, Accept as baseline, and accessibility scans with axe."
sidebar_position: 2
---

# Playwright config and run settings

A replay runs your journeys with your own Playwright config, under a few settings it has to control. Run settings, as `proxymock replay` flags or test config fields, change one run without editing the config.

## Your Playwright config

Think of the config as the definition of your suite. A Playwright project is a named group of tests with its own settings. One project might run the checkout specs in Chromium, another might run them in WebKit, and a setup project can sign in before either runs. Use replay settings when you want to change the target or run a subset for one investigation. [Playwright projects](https://playwright.dev/docs/test-projects)

Put a `playwright.config.ts` at the root of the journeys folder, the folder you pass to `--browser`. Any of `.ts`, `.js`, `.mts`, `.mjs`, `.cts` and `.cjs` works. A config anywhere else, such as one level up next to `package.json`, is not read: move it, or copy the settings you need into one at the journeys root.

The replay keeps the config's projects (browsers, devices and setup projects), `retries`, `workers`, `use` options such as `locale`, `viewport` and `testIdAttribute`, and its `expect` and snapshot settings. A cluster or cloud run carries the config with the journeys.

The replay always sets these, whatever the config says:

| Setting | What the replay does |
|---|---|
| `use.baseURL` | Set to `--test-against`, `--target` or `baseUrl` in the test config. Open pages by path. |
| Headless | Every browser runs headless. |
| Proxy | The browser's traffic goes through the replay's proxy, so mocks and recording work. |
| Service workers | Blocked, so no request is answered where the proxy cannot see it. |
| `outputDir`, `reporter` | Replaced, so the replay can read the results and keep the files. |
| `forbidOnly` | On. `test.only` fails the run. |
| `webServer` | Dropped. Start the frontend yourself before the run. |

When the config does not set them, the replay uses `fullyParallel: true`, `retries: 0`, `workers: 1`, `trace: 'retain-on-failure'` and `screenshot: 'only-on-failure'`. Without a config, every journey runs once in Chromium.

Setup projects run first, and their requests go through the proxy like any journey's, so a login in a setup project is answered from the recording when mocks are on. `globalSetup` and `globalTeardown` run in Node outside the proxy, so they reach the real backends. Use a setup project, a [storage state](./write-journeys.md#start-signed-in), or [roles](./write-journeys.md#sign-in-as-several-users) for several users, when the login should stay off the real APIs.

### An example config

```ts title="journeys/playwright.config.ts"
import os from 'node:os';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const signedIn = path.join(os.tmpdir(), 'shopper.json');

export default defineConfig({
  retries: 1,
  workers: 2,
  use: {
    locale: 'en-US',
    testIdAttribute: 'data-test',
    video: 'retain-on-failure',
  },
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01 },
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: signedIn },
      dependencies: ['setup'],
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], storageState: signedIn },
      dependencies: ['setup'],
    },
  ],
});
```

```ts title="journeys/auth.setup.ts"
import os from 'node:os';
import path from 'node:path';
import { test as setup, expect } from '@playwright/test';

setup('sign in as the test shopper', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(process.env.SHOP_USER!);
  await page.getByLabel('Password').fill(process.env.SHOP_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('account-menu')).toBeVisible();
  await page.context().storageState({ path: path.join(os.tmpdir(), 'shopper.json') });
});
```

The setup project signs in once and saves the session in the temp folder, outside the journeys folder, so it is never packed with the journeys. A session saved under a `.auth` folder, as Playwright's own examples do (`playwright/.auth/user.json`), is also left out when the journeys are packed for a cluster or cloud run. Each journey then runs twice, once in Chromium and once in Firefox, starting signed in. There is no `baseURL` and no `webServer`, because the replay sets the first and drops the second. Use a test account made for the purpose: a journey runs in a cluster and its trace shows what it typed. The email and password come from variables the test config sets from secrets; see [Sign in through the login page](./write-journeys.md#sign-in-through-the-login-page), which also covers authenticator codes, single sign-on and passkeys.

## Run settings

Run settings override the config for one run. They are flags on both `proxymock replay --browser <dir>` and `proxymock cluster replay start --browser <dir>`, and fields of `generator.browser` in the [test config](../../reference/configuration/browser.md).

In the dashboard, the Replay form shows the browsers, devices, retries, flaky handling and video of a browser replay in its Configuration step, and the command panel prints them as these flags.

| Flag | Test config field | What it does |
|---|---|---|
| `--browser-engines chromium,firefox,webkit` | `browsers` | Run every journey in each browser. Branded `chrome` and `msedge` also work where they are installed, so not in a cluster. |
| `--browser-devices "iPhone 15","Pixel 7"` | `devices` | Run every journey on each Playwright device: its viewport, user agent, touch and default browser. |
| `--browser-project <name>` | `projects` | Run only this project of the config, with the projects it depends on. Repeatable. |
| `--browser-retries <n>` | `retries` | Retry a failed journey up to `n` times. |
| `--browser-fail-on-flaky` | `failOnFlaky` | Count a journey that passed only on a retry as failed. |
| `--browser-video <mode>` | `video` | Record video: `off`, `on`, `retain-on-failure` or `on-first-retry`. |
| `--browser-shard <i>/<n>` | `shardIndex`, `shardTotal` | Run share `i` of `n` of the journeys. |
| `--browser-shards <n>` | `shards` | Run the journeys in `n` generator pods at once, merged into one report. `proxymock cloud replay` only. |
| `--browser-viewport 1280x720` | `emulation.viewportWidth`, `emulation.viewportHeight` | Set the viewport. |
| `--browser-locale de-DE` | `emulation.locale` | Set the browser's locale. |
| `--browser-timezone Europe/Berlin` | `emulation.timezoneId` | Set the browser's time zone. |
| `--browser-color-scheme dark` | `emulation.colorScheme` | `light`, `dark` or `no-preference`. |
| `--browser-permissions geolocation` | `emulation.permissions` | Grant these browser permissions up front. |
| `--browser-geolocation 52.52,13.40` | `emulation.geolocation.latitude`, `emulation.geolocation.longitude` | Set the browser's location. |
| `--browser-a11y` | `accessibility.scan` | Scan every page for accessibility violations. See [Accessibility scans](#accessibility-scans). |
| `--browser-a11y-tags wcag2aa,best-practice` | `accessibility.tags` | axe rule tags to scan for. |
| `--browser-a11y-disable-rules color-contrast` | `accessibility.disableRules` | axe rules to leave out. |
| `--browser-a11y-fail-on serious` | `accessibility.failImpact` | Fail a journey with a violation of at least this impact. |
| `--browser-recover` | `recover.enabled` | Let a step whose locator lost its element carry on with a replacement a model suggests. See [Recover during the run](./explore-and-heal.md#recover-during-the-run). |
| `--browser-review` | `pageReview.enabled` | Look for mistakes on every page the journeys open. See [Review page content](./page-review.md). |
| `--browser-review-fail-on high` | `pageReview.failConfidence` | Fail a journey with a new finding of at least this confidence: `high`, `medium` or `low`. |
| `--browser-review-required` | `pageReview.required` | Fail a journey when the model did not review one of its pages. |
| `--browser-review-note <text>` | `pageReview.notes` | Tell the model what is intended. Repeatable. |
| `--browser-review-max-pages 20` | `pageReview.maxPages` | The most pages the model is asked about in one run. |
| `--browser-workers <n>` | `workers` | Run this many journeys at once. Defaults to the config's `workers`, else `1`. `proxymock replay` only; in a cluster set the field. |
| `--browser-update-snapshots <mode>` | none | `proxymock replay` only. Write the baselines the run produced into the journeys folder: `missing`, `changed` or `all`. See [Screenshots and ARIA snapshots](#screenshots-and-aria-snapshots). |

The same settings in a test config:

```json
"browser": {
  "enabled": true,
  "browsers": ["chromium", "webkit"],
  "retries": 2,
  "failOnFlaky": true,
  "video": "on-first-retry",
  "emulation": {
    "locale": "de-DE",
    "timezoneId": "Europe/Berlin",
    "colorScheme": "dark"
  }
}
```

## Browsers and devices

A browser engine and a device profile test different things. The engine renders the page and runs its code. A profile changes browser settings such as the viewport, touch input, and user agent. For example, Chromium at a mobile viewport can reveal a layout issue, while a WebKit project can reveal an engine-specific behavior. [Playwright device emulation](https://playwright.dev/docs/emulation)

```bash
proxymock replay --in <recording> --browser ./journeys \
  --test-against http://localhost:3000 --browser-proxy http://localhost:4140 \
  --browser-engines chromium,webkit --browser-devices "iPhone 15"
```

With `--browser-engines` or `--browser-devices` set, the config's projects are replaced by one project per browser and device. With both, every device runs in every browser, named like `iPhone 15 (webkit)`. Projects that other projects depend on, such as a login setup project, still run first. The first project that is not a setup project is the template: its storage state, `testMatch` and other filters carry over to the new projects. A [role](./write-journeys.md#sign-in-as-several-users) names these generated projects, such as `webkit`, in its `projects`.

To keep the config's projects and run only some of them, use `--browser-project` instead:

```bash
proxymock replay ... --browser-project firefox
```

When the frontend and its API are both on your machine, on different ports, Firefox and WebKit cannot send everything for the API's port to the mocks. proxymock redirects the page's fetch and XHR calls, but a form post, a page load or an event stream to that port reaches the real API. Chromium sends all of them to the mocks.

On your machine, install the browsers the run needs next to `@playwright/test`, for example `npx playwright install chromium firefox webkit`. In a cluster the generator image is the official Playwright image, which has Chromium, Firefox and WebKit.

Each journey is reported once per project, as `[project] title`, such as `[firefox] shopper checks out`.

## Retries and flaky journeys

A retry gives a failed journey another attempt. If checkout passes on retry, the successful attempt shows the flow can work and the failed attempt still gives you evidence to investigate, such as a request timeout or state shared across tests. Choose whether that instability should fail CI with `failOnFlaky`. [Playwright retries and outcomes](https://playwright.dev/docs/test-retries)

With retries, a journey that fails and then passes on a retry is **flaky**. A flaky journey counts as passed, and the terminal summary counts it separately:

```text
  ~ [webkit] shopper checks out (checkout.spec.ts:3) 6.212s flaky: passed on attempt 2

Browser journeys: 4 passed, 0 failed, 0 skipped, 1 flaky
```

Add `--browser-fail-on-flaky`, or set `failOnFlaky`, to count a flaky journey as failed, so it fails the `browserJourneyPassPct` goal. The report shows each journey's attempts and keeps the files of the failed ones; see [Read the results](./read-results.md#journeys).

## Video

`--browser-video` sets Playwright's video mode for the run, over the config's `use.video`:

| Mode | Keeps a video of |
|---|---|
| `off` | Nothing. The default. |
| `on` | Every journey. |
| `retain-on-failure` | Each journey that failed. |
| `on-first-retry` | The first retry of each journey that failed once. |

Videos are kept with the report beside the screenshots and traces, and play on the report's **Journeys** tab. When space runs short, the files of failed attempts are kept first.

## Split journeys across CI jobs

Workers let tests run concurrently inside a job. Sharding divides the suite into separate portions that independent jobs can run at the same time. For example, four CI jobs can each run one portion of a browser suite and keep their own failure artifacts. [Playwright sharding](https://playwright.dev/docs/test-sharding)

`--browser-shard <i>/<n>` runs one share of the journeys, the way Playwright's `--shard` does. Each job runs its share as its own replay, with its own result and report. To split one replay across pods with one report instead, see [Split one replay across generator pods](#split-one-replay-across-generator-pods).

Four GitHub Actions jobs, each running a quarter of the journeys in the cluster:

```yaml title=".github/workflows/journeys.yml"
jobs:
  journeys:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@v4
      - name: Run journeys, share ${{ matrix.shard }} of 4
        run: |
          proxymock cluster replay start --in proxymock/recorded --browser ./journeys \
            --target http://shop-frontend.web:80 \
            --browser-shard ${{ matrix.shard }}/4 --wait
```

Each job exits nonzero when its share misses its goals. The flag works the same way on `proxymock replay --browser` in a job that runs the frontend itself.

## Split one replay across generator pods

`--browser-shards <n>` on `proxymock cloud replay` runs one replay's journeys in `n` generator pods at once, each running one Playwright shard:

```bash
proxymock cloud replay --in proxymock/recorded --browser ./journeys \
  --target http://shop-frontend.web:80 --browser-shards 4 --wait
```

- **One job, one pod per shard.** The operator starts the generator as an indexed Kubernetes Job with four pods, spread across nodes where it can. Each pod has its own browser and, when mocks are on, its own responder beside it.
- **One report.** Each pod keeps its share's results with the report. The last pod to finish merges them, so the report's **Journeys** tab, its goals and the journey history read one run. Pass rates, Web Vitals percentiles and accessibility counts are computed over every shard's journeys, not averaged.
- **The replay finishes when every shard has.** If one pod fails to run, the replay fails.

The test config field is `shards`, and the replay launcher's field is **Generator pods** under **Test settings**. Sharding needs a replay whose report Speedscale cloud keeps, such as one from the dashboard or `proxymock cloud replay`. A cloud-free cluster replay runs in one pod, and a generator that is not part of a sharded job, such as `proxymock replay` on your machine, runs every journey.

## Screenshots and ARIA snapshots

A baseline is an approved expected result checked into the suite. A screenshot baseline captures visual details such as spacing and alignment. An ARIA snapshot captures the accessible structure, including roles and names, so it can catch a navigation item that lost its name even if the page looks the same. Use each where that kind of change matters. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) · [Playwright ARIA snapshots](https://playwright.dev/docs/aria-snapshots)

`toHaveScreenshot`, `toMatchSnapshot` and `toMatchAriaSnapshot` work as they do in Playwright, against baselines beside the specs:

```ts
test('home page looks right', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveScreenshot('home.png');
  await expect(page.getByRole('navigation')).toMatchAriaSnapshot({ name: 'nav.aria.yml' });
});
```

On your machine, write or refresh the baselines with `--browser-update-snapshots`:

```bash
proxymock replay ... --browser-update-snapshots missing
```

`missing` writes baselines that do not exist yet, `changed` also rewrites the ones that no longer match, and `all` rewrites every one. proxymock prints each file it wrote.

A cluster or cloud run carries the baselines with the journeys: images up to 15 MB in total, and `.yml` ARIA snapshots with the specs.

Playwright names a screenshot baseline after the project and the platform, such as `home-chromium-darwin.png`. A baseline made on a Mac therefore never matches the Linux browsers in a cluster. To get Linux baselines:

1. Run the journeys in the cluster. The comparison fails because the cluster's baseline is missing, and the report keeps the image the run took.
2. On the report's **Journeys** tab, expand the journey and select **Accept as baseline** on the image the run took.

The image is stored with the snapshot's journeys, and the next replay of that snapshot compares against it. **Accept as baseline** works on cloud reports of snapshots that carry journeys.

![A visual comparison showing expected, actual and diff images with Accept as baseline](./images/browser-visual-comparison.png)

Compare the expected and actual page before accepting a baseline. Accept an intentional design change, then rerun the snapshot; a rendering regression needs a frontend fix.

### Review changed screenshots

When a comparison fails on your machine or in CI, `proxymock replay` keeps the expected, actual and diff images in the replay output under `browser-artifacts/`, and lists each changed screenshot in `screenshot-review.json` and in the summary's **Screenshots to review** table. The pull request comment shows the same table; in GitLab CI its images link to the job's artifact files. Each changed screenshot stays a failure until someone decides:

- **Accept** makes the image the journey took the new baseline in the journeys folder, so the journey passes when it runs again.
- **Reject** records that the image shows a change to fix. The baseline stays, and the journey keeps failing until the page is fixed.

Decide from the command line:

```bash
proxymock journeys screenshots proxymock/results/replay-2026-12-01
proxymock journeys screenshots accept proxymock/results/replay-2026-12-01
proxymock journeys screenshots reject proxymock/results/replay-2026-12-01 --baseline home.spec.ts-snapshots/hero-chromium-linux.png --reason "the banner lost its padding"
```

Without `--baseline`, `accept` and `reject` take every screenshot no one has decided on. In proxymock web, the run's **Journeys** view shows the three images side by side with **Accept as baseline** and **Reject**.

To review a new baseline like code, `accept --pr` proposes it instead of writing it: it commits the images to the branch `proxymock/screenshots/<base>` through the GitHub or GitLab API and opens a pull request or merge request into the base branch, where the changed files show the old and new image. Merging it accepts them; closing it rejects them. The repository, base branch and token are found as for [`journeys heal --pr`](./explore-and-heal.md#propose-the-fix-as-a-pull-request). In CI, the GitHub Action's `screenshots-pr` input and the GitLab component's `screenshots-mr` input do this after a failed replay.

## Accessibility scans

A scan checks the page against automated rules, such as whether a form field has an accessible name. A scan after an interaction can catch issues in UI that only appears after a click, such as a checkout dialog. Include manual checks for experiences that need human judgment, such as whether the page makes sense with a screen reader. [Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing) · [W3C accessibility guidelines](https://www.w3.org/WAI/standards-guidelines/wcag/)

`--browser-a11y` scans every page each journey shows with [axe-core](https://github.com/dequelabs/axe-core), when the page loads and again when the journey ends, so a single-page app's final state is covered too. You write nothing in the journeys:

```bash
proxymock replay --in <recording> --browser ./journeys --test-against http://localhost:3000 \
  --browser-proxy http://localhost:4140 --browser-a11y --browser-a11y-fail-on serious
```

```text
  ✗ shopper checks out (checkout.spec.ts:3) 2.104s
      accessibility: 1 serious or worse violation(s): color-contrast (serious) on http://localhost:3000/checkout
      accessibility (serious): color-contrast on http://localhost:3000/checkout, 3 element(s): Elements must meet minimum color contrast ratio thresholds

Browser journeys: 0 passed, 1 failed, 0 skipped
Accessibility: 4 violation(s) on 3 page(s), 0 critical, 1 serious
```

The scan checks the WCAG 2.0 and 2.1 A and AA rules unless `--browser-a11y-tags` names others, such as `best-practice`. Without `--browser-a11y-fail-on`, violations are reported and do not fail a journey; a [goal](./read-results.md#goals) such as `browserA11yCriticalCount` at most `0` can gate the replay instead. The report's **Journeys** tab lists each journey's violations; see [Read the results](./read-results.md#accessibility).

The scan needs axe-core. On your machine, install it next to the journeys with `npm install -D @axe-core/playwright`; without it the replay says so and reports no accessibility metrics. In a cluster the generator image provides it.

### Scans inside a journey

To check one element or one state yourself, call `@axe-core/playwright` in the journey:

```ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('checkout has no accessibility violations', async ({ page }) => {
  await page.goto('/checkout');
  const results = await new AxeBuilder({ page }).include('#payment').analyze();
  expect(results.violations).toEqual([]);
});
```
