---
title: "MCP Tools & Prompts Reference"
description: "Reference for every tool, prompt, and resource the proxymock MCP server exposes to AI coding assistants."
sidebar_position: 7
---

# MCP Tools & Prompts Reference

> **Generated file: do not edit by hand.** Run `proxymock mcp docs` to regenerate it from the MCP server's live tool registry.

This page lists everything the **proxymock** MCP server exposes to an AI coding assistant. Select your coding agent and installation scope in [Model Context Protocol](./mcp.md) before installing the MCP server or skills. You rarely call these by name. Describe what you want and the assistant picks the right tool.

- **Tools** are actions the assistant invokes on its own (record, replay, analyze). Ones marked _read-only_ never change your files or services.
- **Prompts** are workflows you trigger explicitly (often as slash commands).
- **Resources** are recorded artifacts the assistant can read for context.

## Tools

### Bootstrap

#### `inventory`

_Read-only._

List the starting points a repository offers for a first regression test when the service or a new endpoint has no recording yet. Read-only: scans the directory and, when Speedscale cloud is configured, lists the tenant's services. Never contacts a cluster.

Ranks each source by how little the user must supply and how real its values are:

- 0  existing proxymock recording (extend it with the new requests)
- 1a Speedscale cloud capture of a matching service (pull_remote_recording)
- 1b fresh capture in a Kubernetes cluster (offered, never auto-selected: confirm the context and workload with the user)
- 2  traffic artifacts in the repo: Postman, HAR, GoReplay (import_traffic), k6, Gatling, e2e suites, traffic drivers
- 3a OpenAPI spec (generate, then rewrite its placeholders)
- 3b protobuf, 3c GraphQL schema (write the requests from the spec)
- 4  the code itself, always the filler for the new behavior

Returns the ranked table, the recommended base and filler, and the same data as JSON. Every source is only a driver: replay its requests through record_traffic_start so tests and mocks land in one recording.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `offline` | boolean | no | Skip the Speedscale cloud service lookup. Defaults to false. |
| `root` | string | no | Directory to inventory, relative to the working directory. Usually the service's directory; default '.'. |

#### `test_plan`

_Read-only._

Check a test plan against the recorded traffic. A test plan (proxymock/plans/&lt;name&gt;.yaml) lists the requirements a change must meet, from a PRD, a ticket or the code, and the requests that test each one: a case is a request such as "GET /orders/&#123;id&#125;" and the status it must get. You write the plan; this tool never decides what a requirement means.

Each case comes back as one of:

- covered: the recording has the request, answered with the expected status
- contradicted: the recording has this exact request (no &#123;name&#125; in it), but never with that status (a new requirement, or one the service does not meet today)
- spec-only: the OpenAPI spec documents it; write the request with the generate tool
- uncovered: nothing in the workspace sends this request, or a templated request was only recorded with other statuses; send one through record_traffic_start

with what closes each gap. Once the gaps are closed, pass the plan to replay_traffic as 'plan' to get a result per requirement. Read-only. The plan format: name, source, then requirements, each with id, text, source and cases; each case has id, category (functional, contract, negative, auth, journey, load), request and expect.status (such as 201 or 4xx). 'proxymock plan init &lt;name&gt;' writes a template.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `plan` | string | **yes** | A plan file, or the name of a plan in proxymock/plans/. |
| `in-directory` | array | no | Recording directories to look for the cases in. Default: the proxymock workspace in the working directory. |
| `spec` | string | no | OpenAPI spec; defaults to proxymock/applications/&lt;workload&gt;.openapi.yaml when there is one. |
| `workload` | string | no | The recorded workload, when the recording holds several. |

### Record

#### `record_traffic_start`

Records inbound calls made to the current application. Also records outbound calls made by the application to APIs, databases and other external systems. Recorded API traffic is stored in the directory specified.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `out-directory` | array | **yes** | Directories to write recorded test and mock request/response files to. Unless otherwise instructed use 'proxymock/recorded-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. |
| `app-port` | string | no | The port on which the application is listening, e.g. 8080 |
| `ibmmq` | string | no | JSON file naming an IBM MQ queue manager and the queues to record from it. The format is in 'proxymock record --help' under IBM MQ. |
| `log-to` | string | no | File path to redirect all proxymock output to |
| `proxy-in-port` | string | no | Port where proxymock will listen for inbound traffic to forward to your app-port (default 4143) |

#### `record_traffic_stop`

Stops the traffic recorder started by record_traffic_start

_No parameters._

### Mock

#### `mock_server_start`

Start a standalone mock server using recorded RRPairs. Fails closed by default: unmatched calls return 404; set no-passthrough=false only when live upstream calls are intended. Returns ready only after health and child listener ownership checks. Java HTTPS: use the CLI app wrapper instead of a standalone JVM configured only with HTTP_PROXY/HTTPS_PROXY. Stop this MCP mock first, then run from the app repository:

proxymock mock --in &lt;recording&gt; --no-passthrough --no-cert-install -- java -jar app.jar

Or: proxymock mock --in &lt;recording&gt; --no-passthrough --no-cert-install -- env -u AWS_PROFILE AWS_ACCESS_KEY_ID=dummy java -jar app.jar

Automated runs skip macOS keychain installation with --no-cert-install; configure client CA trust separately. The wrapper sets JVM http/https proxy properties and a CA truststore, preserving existing JAVA_TOOL_OPTIONS. Direct java/javac/jshell, supported env wrappers (assignments, -u NAME, --, nested env) and a sh -c script that runs the launcher itself are recognised; env -i/-S, launcher scripts and opaque build launchers are not. Do not assume they inherit JVM setup.

App wrapping, app readiness and database mappings are not supported by mock_server_start. Use CLI --proxy-out-port &lt;port&gt; --health-port &lt;port&gt; --app-health-endpoint `http://localhost:<app-port>/health` and --map &lt;listen-port&gt;=&lt;protocol&gt;://&lt;recorded-host&gt;:&lt;port&gt; as needed. Database clients must connect to the mapped local port. Proxy variables alone do not redirect every client. Keep --no-passthrough for isolated tests; use dummy credentials and verify HIT/MISS/PASSTHROUGH before claiming every dependency is mocked.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories containing the mock RRPair files. Directories are read recursively. Usually these directories end with 'proxymock' and are contained in the current repository. |
| `chaos` | array | no | Repeatable '&lt;filter query&gt;:&lt;effect&gt;=&lt;value&gt;[,...]' specs, for example '(location REGEX "^/api/checkout"): latency=2s,percent=25'. The scope is the same filter query language as the search_traffic filter-query param ('*' matches everything). Effects are latency=2s\|3x\|100ms-2s, status=500\|503, connection=refuse\|reset\|stall\|drop, bandwidth=100KB/s (B/s, KB/s or MB/s; paces the body and cuts it off at max-latency), body=corrupt\|truncate[:&lt;bytes&gt;], header=Name:Value, no-response, plus the knobs percent=, seed=, sticky, max-latency=. Suffix an effect with '@&lt;percent&gt;' to give it its own probability. Prefer this over 'fault' for scoped, reproducible chaos. |
| `fault` | array | no | Repeatable '&lt;regexp&gt;:action=value[,action=value...]' specs. Rate alone injects intermittent 503s; body=corrupt\|truncate\|truncate:&lt;bytes&gt; returns a well-formed shorter body; connection=refuse\|reset\|stall\|drop faults the socket (drop cuts the stream mid-response). |
| `health-port` | string | no | Health port, 1-65535 (default: an available port). Must differ from the proxy port. |
| `log-to` | string | no | File path to redirect all proxymock output to |
| `mock-reload-interval` | string | no | Hot-reload check interval such as '1s'. Omit to disable. |
| `mock-timing` | string | no | Response timing: 'none', 'recorded', or a multiplier such as '5x'. |
| `no-passthrough` | boolean | no | Disable live upstream passthrough (default true). Keep true to mock all dependencies. |
| `out-directory` | array | no | Directories to write new mock request/response files to. MATCH, NO_MATCH, AND PASSTHROUGH seen by mock server. If not provided, defaults to a timestamped directory. Unless otherwise instructed use 'proxymock/results/mocked-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. Keep it under 'results/': output written next to the recordings is read back as input on the next run. |
| `proxy-out-port` | string | no | Outbound proxy port, 1-65535 (default 4140). |
| `response-selection` | string | no | Duplicate-signature response selection: 'round-robin' (default) or weighted-by-copy-count 'random'. |
| `startup-timeout` | string | no | Maximum wait for health and listener ownership, e.g. '30s' (default). Must be positive. |

#### `mock_server_stop`

Stop the running mock server.

_No parameters._

### Replay

#### `replay_traffic`

Replay recorded RRPairs from test files against an HTTP server URL, on this machine. This is 'proxymock replay'; every parameter maps onto its flag of the same name.

By default each request is replayed once, which acts as a regression test. Shape load with 'vus' (concurrency) and 'for' or 'times', with 'sessions' (replay recorded actors' sessions), with 'stages' (a multi-stage ramp), or with 'load-plan' (independent load groups); add 'load-test' for high-throughput runs. Use 'fail-if' to encode pass/fail conditions such as a latency budget.

Regression checks for a code change: pass 'baseline' with an earlier replay's output directory and 'fail-on-new-mismatch' to fail only on mismatches that are new since then; 'verify-fix' (with 'expect') to confirm that recorded errors now succeed; 'ignore-body-changes' to score status codes only; 'semantic' to score response bodies by similarity instead of failing on any field change; 'require-blueprint' to fail unless a blueprint's transforms ran.

The replay is held to a test config's goals, as a cloud replay is: the built-in regression config by default (assertions must all pass, and no virtual user may fail), or the workspace config named by 'test_config'. Goals with a local source (match rate, response rate, request counts, throughput, latency, failed virtual users, and assertion percentages, computed by running the config's assertion groups) are evaluated; goals on mock match statistics or container CPU and memory are reported by name as not evaluated locally. A missed goal fails the replay with exit code 1, the same code a triggered 'fail-if' condition uses; either one fails the run.

The replay runs in the background: use the list_running tool to see when it finishes and the read_process_logs tool to inspect results, which include the exit code, a TEST CONFIG GOALS section naming each goal as PASS, FAIL or NOT EVALUATED, a READINESS section grading the run A to F per family on the same scale as a Speedscale cloud report with a Ready or Not ready verdict, and whether any 'fail-if' condition triggered. The verdict, including the goal verdict under "goals" and the readiness grade under "goals.readiness", is written to replay-verdict.json in the output directory. The readiness verdict sets the exit code only when the test config's readiness section marks a family as blocking. When a request, journey or gate fails, the output directory also holds replay-failures/index.json: one entry per distinct failure with its likely cause (sut-regression, mock-gap, credentials, volatile-data, environment, test-config or test-repair), a JSON bundle of the evidence (recorded and replayed pair, changed fields, and the calls the application made to its mocked dependencies meanwhile) and a fix prompt in Markdown. Read it before the individual RRPairs: it is the short way from a failed replay to the change that fixes it. After completion, run the generate_report tool on the output directory for latency percentiles and quality scores.

Set 'test_config' to run a test config authored in this workspace as the base config for the replay (author one with the test_config tool); the parameters above still override its load settings, and its goals still apply.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories containing the test RRPair files. Directories are read recursively. Usually these directories end with 'proxymock' and are contained in the current repository. |
| `baseline` | string | no | Output directory of an earlier replay of the same recording. Pairs are matched by refUuid, so the verdict can tell a mismatch that already existed there from a new one. It also scores response fields that vary across calls to an endpoint, which are otherwise ignored: one that changed in this replay but on no call to that endpoint in the baseline is a mismatch. |
| `browser` | string | no | A directory of Playwright journeys (spec files) to run instead of replaying the recorded tests. A playwright.config at its root is honored (projects, retries, use); the browser_* settings override it for this run. 'test-against' is then the frontend's base URL. Needs node and @playwright/test with its browsers installed next to the journeys. To answer the frontend's API calls from mocks, start mock_server_start on the recording and pass its proxy as 'browser-proxy' with 'browser-ignore-https-errors'. Each journey's result (per project, with attempts and a flaky outcome) is in browser-journey-results.json in the output directory and in replay-failures/. |
| `browser-a11y` | boolean | no | With browser: scan every page each journey shows for accessibility violations with axe-core (WCAG 2.0 and 2.1 A and AA by default). Each journey's violations, worst first, are in its results; the browserA11y* goal metrics count them for the run. axe-core comes from @axe-core/playwright next to the journeys, or the browser generator image. |
| `browser-a11y-disable-rules` | array | no | With browser: axe rule ids to leave out, such as color-contrast. Implies the scan. |
| `browser-a11y-fail-on` | string | no | With browser: fail a journey with a violation of at least this impact. Implies the scan. |
| `browser-a11y-tags` | array | no | With browser: axe rule tags to scan for instead, such as wcag2aa or best-practice. Implies the scan. |
| `browser-affected` | boolean | no | With 'browser': run only the journeys the code changes since the target branch can affect, by the source files, API calls and pages each reached when it last passed. A journey that cannot be judged runs. The replay's summary lists the ones left out and why; browser_journeys action=affected lists them without running. |
| `browser-answer-api-key-env` | string | no | With 'browser-answer-model': name of the environment variable holding the model's API key (openai, anthropic, azure-openai). The key itself is never passed. |
| `browser-answer-endpoint` | string | no | With 'browser-answer-model': API root of an openai-compatible server, such as http://localhost:11434/v1 for Ollama. |
| `browser-answer-model` | string | no | With 'browser': the model that judges the answers journeys attach as speedscale:answer, against the criteria they give. Default the 'browser-review-model'. A journey whose answer no model judges fails. Each question, answer and criterion is sent to it, so name one the user approved for their app. |
| `browser-answer-provider` | string | no | With 'browser-answer-model': its provider. Default openai-compatible with 'browser-answer-endpoint', else bedrock. |
| `browser-block` | array | no | With 'browser': URL globs to abort in the browser, for analytics or chat scripts that make journeys nondeterministic. |
| `browser-changed-since` | string | no | With 'browser': the branch or commit to count changes from. Implies 'browser-affected'. Default: the pull request's target branch, else origin's default branch. |
| `browser-color-scheme` | string | no | With browser: the color scheme pages see. |
| `browser-devices` | array | no | With browser: run every journey on each Playwright device, such as "iPhone 15" or "Pixel 7" (viewport, user agent, touch and the device's engine). |
| `browser-engines` | array | no | With browser: run every journey in each browser: chromium, firefox, webkit, or a branded channel such as chrome or msedge (installed separately; not available in a cluster). Replaces the journeys' own projects, keeping projects they depend on such as a login setup. |
| `browser-fail-on-flaky` | boolean | no | With browser: count a journey that passed only on a retry as failed. |
| `browser-geolocation` | string | no | With browser: browser location as LATITUDE,LONGITUDE, for example 52.52,13.40. |
| `browser-ignore-https-errors` | boolean | no | With 'browser': accept any TLS certificate in the browser, needed when 'browser-proxy' intercepts HTTPS. |
| `browser-locale` | string | no | With browser: browser locale, for example de-DE. |
| `browser-no-quarantine` | boolean | no | With browser: let quarantined journeys fail the replay too, to check whether one is fixed. By default the workspace's browser-quarantine.json applies (see browser_journeys action=quarantine): those journeys run and are reported but cannot fail the replay. |
| `browser-passing-run` | array | no | With 'browser': output directories of earlier passing runs to read what the journeys reached from, beside the workspace's results. Implies 'browser-affected'. |
| `browser-permissions` | array | no | With browser: browser permissions to grant up front, for example geolocation. |
| `browser-project` | array | no | With browser: run only these projects of the journeys' own playwright.config, with the projects they depend on. |
| `browser-proxy` | string | no | With 'browser': send the browser's traffic through this HTTP proxy, for example a running mock server at http://localhost:4140, so the frontend's API calls are answered by mocks. |
| `browser-recover` | boolean | no | With browser: let a step whose locator no longer finds its element carry on with a replacement a model suggests from the page's accessibility tree. A journey that recovers passes only if its calls are all answered from the recording and any product or quantity it then sends is confirmed, by the newest passing run in the workspace's results, a speedscale:protect annotation or what it sent before; it is reported with the old and new locator. replay_traffic asks the model its browser-recover-model parameter names; a cluster or cloud replay asks the tenant's configured model. |
| `browser-recover-api-key-env` | string | no | With 'browser-recover-model': name of the environment variable holding the model's API key (openai, anthropic, azure-openai). The key itself is never passed. |
| `browser-recover-endpoint` | string | no | With 'browser-recover-model': API root of an openai-compatible server, such as http://localhost:11434/v1 for Ollama. |
| `browser-recover-model` | string | no | With 'browser': the model asked for a replacement locator when a step's locator finds nothing, such as qwen3:14b; turns on 'browser-recover'. The page's accessibility tree is sent to it. |
| `browser-recover-provider` | string | no | With 'browser-recover-model': its provider. Default openai-compatible with 'browser-recover-endpoint', else bedrock. |
| `browser-retries` | number | no | With browser: retry a failed journey up to this many times; one that passes on a retry is reported flaky. Omit to keep the journeys' config (else 0). |
| `browser-review` | boolean | no | With browser: look for mistakes on every page the journeys show: raw template text, covered text and broken images with plain checks, and typos, wrong amounts and cut-off content with a model. Findings are reported with an id, a confidence and whether they are new; they fail nothing by default. A page listed as not reviewed was not found clean. replay_traffic asks the model its browser-review-model parameter names; a cloud replay asks the tenant's configured model. Accept a finding that is right with browser_journeys action=findings. |
| `browser-review-api-key-env` | string | no | With 'browser-review-model': name of the environment variable holding the model's API key (openai, anthropic, azure-openai). The key itself is never passed. |
| `browser-review-endpoint` | string | no | With 'browser-review-model': API root of an openai-compatible server, such as http://localhost:11434/v1 for Ollama. |
| `browser-review-fail-on` | string | no | With browser: fail a journey with a new page review finding of at least this confidence. Implies the review. |
| `browser-review-max-pages` | number | no | With browser: the most pages sent to the page review's model in one run (default 50). Implies the review. |
| `browser-review-model` | string | no | With 'browser': the model asked for mistakes on the pages the journeys show; it must read images. Turns on 'browser-review'. Each page's screenshot, text and API responses are sent to it, so name one the user approved for their app. |
| `browser-review-notes` | array | no | With browser: what is intended, for the page review, such as "product pictures are emoji". Implies the review. |
| `browser-review-provider` | string | no | With 'browser-review-model': its provider. Default openai-compatible with 'browser-review-endpoint', else bedrock. |
| `browser-review-required` | boolean | no | With browser: fail a journey when the model did not review one of its pages. Implies the review. |
| `browser-shard` | string | no | With browser: run one share of the journeys as INDEX/TOTAL, for example 2/4. |
| `browser-timezone` | string | no | With browser: browser time zone, for example Europe/Berlin. |
| `browser-update-snapshots` | string | no | With 'browser': write the screenshot and ARIA snapshot baselines the run produced back into the journeys directory (Playwright's --update-snapshots). |
| `browser-video` | string | no | With browser: Playwright's video mode. Omit to keep the journeys' config (else off). |
| `browser-viewport` | string | no | With browser: browser viewport as WIDTHxHEIGHT, for example 1280x720. |
| `browser-workers` | number | no | With 'browser': journeys to run in parallel browser contexts. Omit to keep the journeys' config (else 1). |
| `expect` | string | no | Regular expression selecting the recorded-error endpoints 'verify-fix' expects to be fixed. Requires 'verify-fix'. |
| `fail-if` | array | no | Condition expressions that mark the replay as failed (exit code 1) when any is true, e.g. ["latency.p99 &gt; 100", "requests.result-match-pct &lt; 95.5"]. A single string is still accepted. 'requests.result-match-pct' compares status codes only; 'requests.response-match-pct' is the share of replayed pairs whose response matched, body included, as replay-verdict.json scores them, and is not reported in load test mode. Applies in addition to the test config's goals. Check the process logs to see whether a condition triggered. |
| `fail-on-new-mismatch` | boolean | no | Exit 3 when a pair fails differently than it failed in 'baseline' (a pair that already failed there is exempt only from that same failure). Requires 'baseline'; cannot be combined with 'verify-fix'. |
| `for` | string | no | How long to run the replay, as a Go duration string (e.g. '30s', '5m'). Traffic is replayed continuously, on a loop, until the duration expires. Mutually exclusive with 'times'. Omit both to replay each request exactly once. |
| `ignore-body-changes` | boolean | no | Score only response status codes, not response bodies, when building the verdict. Cannot be combined with 'semantic'. |
| `llm-api-key-env` | string | no | Name of the environment variable holding the API key for the model under evaluation. It replaces the recorded credential on LLM requests: a Bearer token, or the x-api-key header of an Anthropic Messages request that carries one. On a Bedrock request it is an Amazon Bedrock API key, sent as a Bearer token in place of the recorded SigV4 signature. Pass the variable's name, never the key. |
| `llm-model` | string | no | Model name to send in recorded LLM requests in place of the recorded one, to evaluate another model or checkpoint on the prompts production sent. Applies to OpenAI-compatible, Anthropic Messages, Ollama and Amazon Bedrock requests; everything else in each request is sent as recorded. A Bedrock request names its model in the URL, where a model id or an inference profile ARN replaces it; one signed with SigV4 is changed only together with llm-api-key-env, because its signature covers the URL. Point test-against at the model server. LLM calls recorded from an application are outbound and are mocked by default, so also set tests-filter to select them, e.g. '(direction IS OUT)' or '(networkaddr IS "api.openai.com:443")'; a recording made in front of the model server needs no filter. replay-verdict.json then reports LLM quality (tool-call match, divergence and failure rates), which fail-if can gate on as llm.tool-call-match-pct, llm.divergence-pct and llm.failure-pct. |
| `llm-seed` | number | no | Whole-number seed to set on every recorded LLM request, replacing the recorded value or adding one where the request had none. Applies to OpenAI-compatible chat and completions requests ('seed') and Ollama requests ('options.seed'). Anthropic Messages and the OpenAI Responses API have no seed, so those requests are sent without one, and a Bedrock request is not changed. A seed makes sampling repeatable only as far as the model server honours it. Omit it to send each request as recorded. Use the same value on every run you compare. |
| `llm-temperature` | number | no | Temperature to set on every recorded LLM request, replacing the recorded value or adding one where the request had none, to cut run-to-run noise when comparing models; 0 is the usual choice. Applies to OpenAI-compatible and Anthropic Messages requests ('temperature') and Ollama requests ('options.temperature'); a Bedrock request is not changed. Omit it to send each request's sampling settings as recorded. Use the same value on every run you compare: score_replay refuses to compare two runs pinned differently. |
| `load-plan` | string | no | Path to an experimental JSON load plan (a generator config of independent HTTP load groups), the file 'proxymock replay --load-plan' reads. Cannot be combined with 'vus', 'sessions', 'stages', 'for', 'times' or 'no-out'. |
| `load-test` | boolean | no | Load test mode only writes a sample of failed or non-matching requests to disk, trading granular data collection for replay speed. Recommended for high-throughput load tests (many vus or long durations). Responses are not scored, so 'requests.result-match-pct' is not reported and cannot be used in 'fail-if', and the verdict checks and 'require-blueprint' are refused with it. When the app runs behind 'proxymock mock', start the mock without an output directory. |
| `log-to` | string | no | File path to redirect all proxymock output to |
| `min-dependency-answered` | number | no | Percent (0..100) of its calls each dependency must have answered, by a mock hit or a passthrough. A dependency below it, or one that answered none, makes the verdict not-covered, which exits 4 when 'fail-on-new-mismatch', 'fail-if' or 'test-config' is set (not with 'verify-fix'). Default 0: only a dependency that answered none. |
| `mocks_out` | string | no | The directory the mock server (mocks or 'proxymock mock --out') wrote while it served this replay's dependencies. Requires 'test_config'. It evaluates the config's httpOutput assertion and grades the Mock fidelity and Data layer readiness families; without it they are not evaluated. |
| `no-out` | boolean | no | Do not write observed requests/responses to disk. Mutually exclusive with 'out-directory'. Verdict checks ('baseline', 'verify-fix', 'semantic', 'fail-on-new-mismatch') and 'load-plan' need the output, so they are refused with it. |
| `out-directory` | array | no | The one directory to write observed replay request/response files to, as a single-element array (a replay writes to exactly one output directory; more than one is refused). Required unless 'no-out' is set. Unless otherwise instructed use 'proxymock/results/replayed-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. Keep it under 'results/': output written next to the recordings is read back as input on the next run. |
| `plan` | string | no | A test plan (a file, or the name of a plan in proxymock/plans/; check it first with the test_plan tool). The replay then reports, for each requirement, whether it was met, failed or not exercised: in replay-summary.md, plan-result.json, the JUnit report and the failure bundles, which name the requirement each failed request breaks. It does not change the exit code. |
| `require-blueprint` | array | no | Fail if a named blueprint is not loaded, or if none of its transform chains run during the replay. Cannot be combined with 'load-test'. |
| `rewrite-host` | boolean | no | Rewrite the HTTP Host header to match the target hostname:port. Set this when the target server routes requests by Host header (e.g. virtual hosts, ingress controllers). |
| `semantic` | boolean | no | Score response-body similarity (0..1) instead of failing on any stable-field change: at or above 'semantic-pass' a pair matches, below 'semantic-fail' it fails, and between the two it is reported as divergent without failing the run. Uses the built-in offline scorer unless the user's proxymock config chooses another. |
| `semantic-fail` | number | no | Similarity score (0..1) below which a pair fails. Requires 'semantic'. |
| `semantic-pass` | number | no | Similarity score (0..1) at or above which a pair matches. Requires 'semantic'. |
| `sessions` | number | no | Replay recorded sessions as the unit of load instead of virtual users: each slot replays one recorded actor's requests in order, preserving recorded think-time. Overrides 'vus'. |
| `stages` | array | no | A multi-stage load ramp, one entry per stage run in order, each as comma-separated key=value: vus=N, sessions=N (wins over vus), for=D (hold the stage for D; default runs the traffic once), ramp=D (spend the first D of 'for' climbing to the target; min 5s). E.g. ["sessions=5,for=30s", "sessions=50,for=2m,ramp=1m"]. Cannot be combined with 'vus', 'sessions', 'for', 'times' or 'load-plan'. |
| `test-against` | array | no | Where to send the replayed requests. Each entry is a partial or full URL that overrides some or all of the captured URL, and may be scoped to one service as SERVICE=ADDRESS; several entries route several services, the same as repeating 'proxymock replay --test-against'. If not provided, the target depends on the traffic. A single string is still accepted. - If a scheme is provided the scheme of the request will be replaced - If a hostname is provided the hostname of the request will be replaced - If a port is provided the port of the request will be replaced Example test-against addresses: \| Captured URL \| Test Against \| Replay URL \|-----------------------------\|---------------------\|----------- \|https://original.com:443/foo \| http://new.com:8080 \| http://new.com:8080/foo \|https://original.com:443/foo \| http:// \| http://original.com:443/foo \|https://original.com:443/foo \| http://new.com \| http://new.com:443/foo \|https://original.com:443/foo \| new.com \| https://new.com:443/foo \|https://original.com:443/foo \| new.com:8080 \| https://new.com:8080/foo \|https://original.com:443/foo \| :8080 \| https://original.com:8080/foo \|https://original.com:443/foo \| http://:8080 \| http://original.com:8080/foo Database traffic is retargeted by a database address, which also names the database: 'postgres://db:5432/app?sslmode=disable', 'mysql://db:3306/app?ssl-mode=REQUIRED', 'redis://cache:6379/0' (rediss:// for TLS), 'mongodb://db:27017/admin' (for MongoDB the path is the auth database; each command runs against the database it was recorded on) 'sqlserver://db:1433?database=app&amp;encrypt=true&amp;trustservercertificate=true' or 'oracle://db:1521/FREEPDB1' (the path is the service; ?ssl=true for TCPS). Credentials never go in the address; they come from the environment the database's own client reads (PGUSER/PGPASSWORD, MYSQL_USER/MYSQL_PWD, ~/.my.cnf, REDISCLI_AUTH, MSSQL_USER/MSSQL_PASSWORD or ORACLE_USER/ORACLE_PASSWORD) or the test config's generator.postgres, generator.mysql, generator.redis, generator.mongodb, generator.mssql and generator.oracle. Replay changes the database's data, so point it at a disposable instance. |
| `test_config` | string | no | A test config authored in this workspace (proxymock/testconfigs/&lt;name&gt;.json; create and edit one with the test_config tool), or a path to a config JSON file, or the name of a built-in Speedscale config (regression, regression_no_mocks, standard, the performance and chaos configs). It is the base config this replay runs: load shape, chaos and generator behaviour come from it, and the replay is held to its goals and assertion groups. Precedence: the parameters on this tool win over the named config, which wins over the built-in regression config used when this is omitted. Fields a local replay does not honour are reported rather than silently dropped. |
| `tests-filter` | string | no | Filter choosing which recorded RRPairs to replay as tests; everything else is mocked. Default replays inbound traffic. To load a database the app called, use '(direction IS OUT) AND (tech IS Postgres)', '(direction IS OUT) AND (tech IS MySQL)' '(direction IS OUT) AND (tech IS MongoDB)' '(direction IS OUT) AND (tech IS "SQL Server")' or '(direction IS OUT) AND (tech IS Oracle)' with test-against set to the database address. Keep inbound tests too with '(direction IS IN) OR (tech IS MySQL)'. Each parenthesised group holds one filter type. |
| `times` | number | no | Number of times to replay the full traffic set (default 1). Mutually exclusive with 'for'. |
| `upload` | boolean | no | After a browser replay (journeys, from 'browser' or a test config that runs the recording's journeys), upload the run to Speedscale cloud as a report whose Browser Journeys tab shows it, with the API key proxymock already has. The process logs end with the report's URL. The recording is pushed once as the report's snapshot and reused by later uploads. Only the journeys are uploaded: the report's Requests chart and Mocked Responses stay empty. |
| `upload-traces` | boolean | no | With 'upload', upload Playwright traces and videos too. They hold the page's requests, cookies included, unscrubbed, so they stay local by default. |
| `verify-fix` | boolean | no | Read recorded-error to observed-success mismatches as a confirmed fix rather than a regression. Narrow which endpoints count with 'expect'. |
| `vus` | number | no | Number of concurrent virtual users generating load (default 1). Set higher (e.g. 10) together with 'for' or 'times' to run a load test. Each virtual user replays the full traffic set independently. |

#### `replay_debug`

Step through a replay one request at a time. 'start' runs the app on this machine; a session in a cluster is started by the cluster tool's replay-start with debug=true, and one through Speedscale cloud by the cloud_replay tool's start with debug=true, after which every other action here drives that session instead. The generator prepares exactly as replay_traffic does, then PARKS before the first recorded request; each command sends some of the recording and reports, per request, what was sent, what came back versus the recording, which assertions passed, which transforms fired and what variables they changed, plus the report so far. Finishing produces the same report a plain replay does, over what was sent. Select the operation with 'action'.

- 'start': begin a session. Takes the same inputs as replay_traffic (in-directory, test-against, out-directory, test-config, tests-filter, rewrite-host, ...) plus 'pause_on' (breakpoints every run-to stops at), 'idle_timeout' and 'start_at'. Load parameters (vus, sessions, stages, for, times, load-test, load-plan) are refused: a session sends one request at a time, once, in recorded order. Returns once the session is parked (the target answered its readiness probe) or the process exited.
- 'state': where the session is: phase (PREPARING, PARKED, STEPPING, RUNNING_TO, FINISHING, DONE), cursor (the recorded message number sent next), total, sent, skipped, idle deadline, and the newest step results after 'after_seq'.
- 'step': send the next 'count' requests (default 1) and return their step results.
- 'run_to': send requests until a breakpoint fires or the recording ends. 'until' names the breakpoints (assertion-fail, status-mismatch, send-fail, msg:N; 'failure' means the first three); the session's 'pause_on' apply too. With 'to_end' it ignores every breakpoint and runs to the end, which turns the session into an ordinary full replay. Returns the step results, the last of which says why it stopped. A long run returns after 'wait_seconds' with the session still running; call 'state' to keep reading.
- 'skip': pass over the next 'count' requests without sending them. Variables are not touched, so a later request that needed a skipped extraction fails the way it would in a partial run.
- 'jump': skip everything before 'msg_num' and park there. Cannot move backwards.
- 'finish': end the session at the cursor. Skipped requests are not failures. Waits for the process to exit and names replay-verdict.json in the output directory.
- 'abort': cancel the session and stop the process; no verdict is written.

A parked session with no command for 'idle_timeout' (default 30m, max 4h) finishes itself. The step log is also written to &lt;out-directory&gt;/.debug/steps.jsonl. One session per server at a time; an agent that wants a mock for the app's dependencies starts mock_server_start first, as for replay_traffic.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which session operation to run: start, state, step, run_to, skip, jump, retry, set_var, finish or abort. retry sends the pair before the cursor again from the variables it was first sent with (after a mock or variable fix); set_var writes a variable before the next pair and is logged as a step. |
| `after_seq` | number | no | action=state: return only step results newer than this step seq (default: the last 5). |
| `count` | number | no | action=step or skip: how many requests (default 1). |
| `idle_timeout` | string | no | action=start: Go duration after which a session with no command finishes itself (default 30m0s, max 4h0m0s). |
| `in-directory` | array | no | action=start: directories containing the test RRPair files, read recursively. Required for start. |
| `log-to` | string | no | action=start: file path to redirect all proxymock output to |
| `mocks` | array | no | action=start: recorded outbound services (host:port or hostname; '*' for every one) an embedded mock server answers for during the session, so each step reports its mock hits and misses and run_to can stop on 'mock-miss'. The app started with the command gets the proxy settings; unlisted hosts stay real. Omit to leave the app on its real dependencies. |
| `msg_num` | number | no | action=jump: the recorded message number to park at. |
| `name` | string | no | action=set_var: the variable to write, as a transform would (for example a token a later request loads). |
| `no-out` | boolean | no | action=start: do not write observed requests/responses or a verdict to disk. |
| `out-directory` | array | no | action=start: the one directory to write observed replay request/response files and the step log to. Unless otherwise instructed use 'proxymock/results/replayed-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. Keep it under 'results/': output written next to the recordings is read back as input on the next run. |
| `pause_on` | array | no | action=start: breakpoints every run_to stops at, from assertion-fail, status-mismatch, send-fail, msg:N; 'failure' means the first three. Omit to stop only where run_to's own 'until' says. |
| `rewrite-host` | boolean | no | action=start: rewrite the HTTP Host header to match the target hostname:port. |
| `start_at` | number | no | action=start: recorded message number to park at; everything before it is skipped. |
| `test-against` | array | no | action=start: Where to send the replayed requests. Each entry is a partial or full URL that overrides some or all of the captured URL, and may be scoped to one service as SERVICE=ADDRESS; several entries route several services, the same as repeating 'proxymock replay --test-against'. If not provided, the target depends on the traffic. A single string is still accepted. - If a scheme is provided the scheme of the request will be replaced - If a hostname is provided the hostname of the request will be replaced - If a port is provided the port of the request will be replaced Example test-against addresses: \| Captured URL \| Test Against \| Replay URL \|-----------------------------\|---------------------\|----------- \|https://original.com:443/foo \| http://new.com:8080 \| http://new.com:8080/foo \|https://original.com:443/foo \| http:// \| http://original.com:443/foo \|https://original.com:443/foo \| http://new.com \| http://new.com:443/foo \|https://original.com:443/foo \| new.com \| https://new.com:443/foo \|https://original.com:443/foo \| new.com:8080 \| https://new.com:8080/foo \|https://original.com:443/foo \| :8080 \| https://original.com:8080/foo \|https://original.com:443/foo \| http://:8080 \| http://original.com:8080/foo Database traffic is retargeted by a database address, which also names the database: 'postgres://db:5432/app?sslmode=disable', 'mysql://db:3306/app?ssl-mode=REQUIRED', 'redis://cache:6379/0' (rediss:// for TLS), 'mongodb://db:27017/admin' (for MongoDB the path is the auth database; each command runs against the database it was recorded on) 'sqlserver://db:1433?database=app&amp;encrypt=true&amp;trustservercertificate=true' or 'oracle://db:1521/FREEPDB1' (the path is the service; ?ssl=true for TCPS). Credentials never go in the address; they come from the environment the database's own client reads (PGUSER/PGPASSWORD, MYSQL_USER/MYSQL_PWD, ~/.my.cnf, REDISCLI_AUTH, MSSQL_USER/MSSQL_PASSWORD or ORACLE_USER/ORACLE_PASSWORD) or the test config's generator.postgres, generator.mysql, generator.redis, generator.mongodb, generator.mssql and generator.oracle. Replay changes the database's data, so point it at a disposable instance. |
| `test_config` | string | no | action=start: a test config authored in this workspace, a path to a config JSON file, or a built-in Speedscale config name; its goals and assertion groups apply, and its load shape is replaced by the session's. |
| `tests-filter` | string | no | action=start: filter choosing which recorded RRPairs to replay as tests; everything else is mocked. Default replays inbound traffic. |
| `to_end` | boolean | no | action=run_to: ignore every breakpoint and send the rest of the recording. |
| `until` | array | no | action=run_to: breakpoints to stop at (assertion-fail, status-mismatch, send-fail, msg:N, or 'failure' for the first three), in addition to the session's pause_on. |
| `value` | string | no | action=set_var: the value to write. |
| `wait_seconds` | number | no | How long step, run_to, skip, jump and finish wait for the session to park (or the process to exit) before returning what it has so far (default 120, max 600). |

#### `send_one`

Send a single RRPair's request to an arbitrary URL and return the live response (status line, headers, and body). The RRPair file is not modified.

Use this to spot-check one endpoint after a code or RRPair change without running a full replay, e.g. after fixing a body with edit_rrpair. The URL overrides the recorded scheme/host/port; the request path comes from the RRPair.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `file` | string | **yes** | Path to the RRPair file (.json or .md) to send, relative to the working directory. Use a test (inbound) RRPair rather than a mock. |
| `url` | string | **yes** | URL to send the request to, e.g. 'http://localhost:8080'. |

#### `cloud_replay`

Replay recorded traffic in a Kubernetes cluster THROUGH Speedscale cloud: the same request the Speedscale dashboard's replay wizard, 'speedctl infra replay' and 'proxymock cloud replay' send. The recordings are pushed to Speedscale cloud as a snapshot, then Speedscale cloud tells the inspector registered for the chosen cluster to run the replay there, and the report lands in Speedscale cloud with a dashboard link. Select the operation with 'action'.

proxymock has three independent replay paths and this tool is the third. Choose by what the user has access to:

1. On this machine: replay_traffic against a URL, with mock_server_start for the dependencies. No cluster and no login.
2. In a cluster straight from the kubeconfig: the cluster tool's action='replay-start'. It stages the snapshot in the in-cluster forwarder with no Speedscale cloud round-trip (its 'snapshot_source' parameter decides whether it may fall back to a cloud push). Needs a kubeconfig, not a login.
3. In a registered cluster via Speedscale cloud: this tool. Needs a Speedscale cloud login ('proxymock init') and a cluster whose Speedscale inspector is registered with the tenant. It never uses the kubeconfig, so it also reaches clusters the user cannot reach directly.

Discover a target (read-only; answered by Speedscale cloud from what each registered inspector reports, not from the kubeconfig):

- 'clusters': the clusters registered with the tenant, with inspector id and version. Their names are what 'cluster' takes.
- 'namespaces': the namespaces one cluster reports. Needs 'cluster' or 'inspector_id'.
- 'workloads': the workloads and Services in one namespace of that cluster. Needs 'cluster' or 'inspector_id', and 'namespace'. The workload names are what 'workload' and 'routes' take.
- 'defaults' (read-only): where the traffic was recorded and where to replay it by default. With 'snapshot_id' (or 'report_id') it returns what the dashboard's replay wizard pre-fills: the cluster, namespace, per-inbound-slice workload, mocks and test config, from the latest earlier replay of the snapshot, else the namespace it was captured from, and says which evidence it used. With 'in_directories' it reads a recording on disk instead (no login needed): captured in a cluster (Kubernetes tags on the inbound RRPairs, or a pulled snapshot's metadata) or recorded locally by proxymock, plus the address the busiest inbound slice was recorded against, which for a local recording is where the app listened.

Run:

- 'start' (mutates): push the recordings in 'in_directories' (or reuse 'snapshot_id'), then start the replay in 'cluster' and 'namespace'. Give it a destination: 'workload' (every inbound slice goes to that workload), 'routes' (send individual slices to their own workload, in any namespace, or address; combine with 'workload' for the rest), or 'target' (replay against an address; nothing in the cluster is modified and nothing is mocked). Set 'dry_run' to resolve the cluster, routes, mocks and test config and report them without pushing or starting anything, like 'proxymock cloud replay --dry-run'. Omitting both 'mocks' and 'mock_enabled' mocks every recorded outbound dependency of the workload, which is what makes a replay repeatable - the default of every workload replay path: Speedscale cloud, 'speedctl infra replay', 'proxymock cloud replay', 'proxymock cluster replay start' and the proxymock web Replay tab. List keys in 'mocks' to mock only those, or set 'mock_enabled' to false to mock nothing so the workload reaches its real dependencies. Mocking needs a workload to attach a responder to, so a 'target' replay mocks nothing, and asking one to mock is an error. The keys 'mocks' takes come from the cluster tool's action='replay-prepare'. A parameter that does not apply to the replay shape you picked (for example 'snapshot_name' with 'snapshot_id') is refused rather than ignored. Returns as soon as Speedscale cloud accepts the replay, with the report id and dashboard URL. It does NOT wait for the replay to finish.
- 'reports' (read-only): the tenant's replay reports, newest first, each with its verdict, success rate, mock match rate and dashboard link. Narrow the list with 'search', 'service', 'snapshot_id' and 'build_tag'. Use it to find a report id for 'status' or pull_report.
- 'cancel' (mutates, destructive): stop the replay behind 'report_id', the call 'speedctl infra replay cancel' makes. The inspector tears the replay down and the report ends Canceled.
- 'status' (read-only): one report's status as Speedscale cloud sees it (Initializing, Testing, Analyzing, then a terminal verdict: Passed, Missed Goals, Error or Canceled), whether it is done, its success rate, the replay events its components raised (oldest first, each with severity, reason, description and suggested resolutions; they explain a stuck, failed or skewed replay) and, once analyzed, its goals with expected and actual values. Pass the 'report_id' that 'start' returned. Set 'wait' to block until the verdict (bounded by 'timeout_seconds') and get the status changes and new events seen along the way; otherwise call it again a few seconds apart until done is true. Then pull_report downloads the report and its snapshot for analysis.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which operation to run. Read-only: 'clusters', 'namespaces', 'workloads', 'defaults', 'status', 'reports'. Mutating: 'start', 'cancel'. |
| `browser` | string | no | A directory of Playwright journeys (spec files) to run instead of replaying the recorded tests. A playwright.config at its root is honored (projects, retries, use); the browser_* settings override it for this run. action=start: the journeys run in the cluster against 'target', the frontend URL as the cluster reaches it, and are stored with the snapshot. A responder beside the browser answers the frontend's API calls from the recording; no_mocks (or mock_enabled=false) sends them to the real APIs and the report compares them with the recording. 'workload', 'routes', 'mocks' and the mock attachments do not apply. |
| `browser_a11y` | boolean | no | With browser: scan every page each journey shows for accessibility violations with axe-core (WCAG 2.0 and 2.1 A and AA by default). Each journey's violations, worst first, are in its results; the browserA11y* goal metrics count them for the run. axe-core comes from @axe-core/playwright next to the journeys, or the browser generator image. |
| `browser_a11y_disable_rules` | array | no | With browser: axe rule ids to leave out, such as color-contrast. Implies the scan. |
| `browser_a11y_fail_on` | string | no | With browser: fail a journey with a violation of at least this impact. Implies the scan. |
| `browser_a11y_tags` | array | no | With browser: axe rule tags to scan for instead, such as wcag2aa or best-practice. Implies the scan. |
| `browser_color_scheme` | string | no | With browser: the color scheme pages see. |
| `browser_devices` | array | no | With browser: run every journey on each Playwright device, such as "iPhone 15" or "Pixel 7" (viewport, user agent, touch and the device's engine). |
| `browser_engines` | array | no | With browser: run every journey in each browser: chromium, firefox, webkit, or a branded channel such as chrome or msedge (installed separately; not available in a cluster). Replaces the journeys' own projects, keeping projects they depend on such as a login setup. |
| `browser_fail_on_flaky` | boolean | no | With browser: count a journey that passed only on a retry as failed. |
| `browser_geolocation` | string | no | With browser: browser location as LATITUDE,LONGITUDE, for example 52.52,13.40. |
| `browser_locale` | string | no | With browser: browser locale, for example de-DE. |
| `browser_no_quarantine` | boolean | no | With browser: let quarantined journeys fail the replay too, to check whether one is fixed. By default the workspace's browser-quarantine.json applies (see browser_journeys action=quarantine): those journeys run and are reported but cannot fail the replay. |
| `browser_permissions` | array | no | With browser: browser permissions to grant up front, for example geolocation. |
| `browser_project` | array | no | With browser: run only these projects of the journeys' own playwright.config, with the projects they depend on. |
| `browser_recover` | boolean | no | With browser: let a step whose locator no longer finds its element carry on with a replacement a model suggests from the page's accessibility tree. A journey that recovers passes only if its calls are all answered from the recording and any product or quantity it then sends is confirmed, by the newest passing run in the workspace's results, a speedscale:protect annotation or what it sent before; it is reported with the old and new locator. replay_traffic asks the model its browser-recover-model parameter names; a cluster or cloud replay asks the tenant's configured model. |
| `browser_retries` | number | no | With browser: retry a failed journey up to this many times; one that passes on a retry is reported flaky. Omit to keep the journeys' config (else 0). |
| `browser_review` | boolean | no | With browser: look for mistakes on every page the journeys show: raw template text, covered text and broken images with plain checks, and typos, wrong amounts and cut-off content with a model. Findings are reported with an id, a confidence and whether they are new; they fail nothing by default. A page listed as not reviewed was not found clean. replay_traffic asks the model its browser-review-model parameter names; a cloud replay asks the tenant's configured model. Accept a finding that is right with browser_journeys action=findings. |
| `browser_review_fail_on` | string | no | With browser: fail a journey with a new page review finding of at least this confidence. Implies the review. |
| `browser_review_max_pages` | number | no | With browser: the most pages sent to the page review's model in one run (default 50). Implies the review. |
| `browser_review_notes` | array | no | With browser: what is intended, for the page review, such as "product pictures are emoji". Implies the review. |
| `browser_review_required` | boolean | no | With browser: fail a journey when the model did not review one of its pages. Implies the review. |
| `browser_shard` | string | no | With browser: run one share of the journeys as INDEX/TOTAL, for example 2/4. |
| `browser_shards` | number | no | With browser: run the journeys in this many generator pods at once, each one Playwright shard, merged into one report. Default one pod. |
| `browser_timezone` | string | no | With browser: browser time zone, for example Europe/Berlin. |
| `browser_video` | string | no | With browser: Playwright's video mode. Omit to keep the journeys' config (else off). |
| `browser_viewport` | string | no | With browser: browser viewport as WIDTHxHEIGHT, for example 1280x720. |
| `build_tag` | string | no | action=start: build tag recorded on the report. action=reports: only reports with this tag. |
| `cluster` | string | no | action=namespaces, workloads and start: the cluster to use, by the name action='clusters' lists. Pass this or 'inspector_id'. |
| `debug` | boolean | no | action=start: run the replay as a debug session. The workload and mocks are prepared exactly as for a plain replay, then the generator parks before the first recorded request and sends nothing until the replay_debug tool tells it to (step, run_to, skip, jump, finish, abort); the dashboard's report page can drive the same session. Finishing restores the workload like any replay; a session with no command for 'debug_idle_timeout' finishes itself. |
| `debug_idle_timeout` | string | no | action=start with debug=true: Go duration after which a session with no command finishes itself (default 30m, max 4h). |
| `debug_pause_on` | array | no | action=start with debug=true: breakpoints every run_to stops at, from assertion-fail, status-mismatch, send-fail, mock-miss, msg:N; 'failure' means the first three. |
| `debug_start_at` | number | no | action=start with debug=true: recorded message number to park at; everything before it is skipped. |
| `dry_run` | boolean | no | action=start: resolve and report the cluster, namespace, routes, mocks, snapshot source and test config without pushing a snapshot or a test config, or starting anything. The same check as 'proxymock cloud replay --dry-run'. |
| `in_directories` | array | no | action=defaults: the recording to read the origin of. action=start: directories holding the RRPair files to push as the snapshot. Defaults to the working directory. With 'snapshot_id' nothing is pushed, so it is refused there unless it locates the workspace a 'test_config' name is read from. |
| `inspector_id` | string | no | action=namespaces, workloads and start: the cluster to use, by its inspector id. Pass this or 'cluster'. |
| `limit` | number | no | action=reports: most reports to return (default 20, max 100). |
| `mock_attach` | array | no | action=start: attach the mocks for the outbound dependencies a selector matches to a workload other than the default, each entry as SELECTOR=[NAMESPACE/]KIND/NAME[,[NAMESPACE/]KIND/NAME...] (for example 'svc:postgres=deployment/banking-db' or 'glob:mysql*=statefulset/orders-db'). Selectors: exact key, svc:&lt;substring&gt;, host:&lt;hostname&gt;, glob:&lt;pattern&gt;; keys come from the cluster tool's action='replay-prepare', and a selector that matches no mocked dependency is refused. List several workloads after the '=' to attach the same dependencies to each of them, so each gets its own mock server for them (for example 'svc:postgres=deployment/banking-api,deployment/banking-worker'). The last matching entry wins, so a second entry for the same selector replaces the first rather than adding workloads to it; everything unmatched attaches to 'mock_attach_default', else to the first non-Service workload route. KIND is deployment, statefulset, daemonset, replicaset or rollout: a Service cannot carry a responder, so name the workload behind it. Works with the default mock-everything and with 'mocks'; refused when mocking is off (mock_enabled=false or no_mocks). The same vocabulary as 'speedctl infra replay --mock-attach'. |
| `mock_attach_default` | string | no | action=start: attach the mocks no 'mock_attach' selector matches to this workload, as [NAMESPACE/]KIND/NAME, instead of the first non-Service workload route. Use it when the system under test is a Service, or its dependencies are mocked beside another workload. Separate several workloads with commas to mock those dependencies beside each of them (for example 'deployment/banking-api,deployment/banking-worker'). Not a Service. Refused when mocking is off. |
| `mock_enabled` | boolean | no | action=start: true or omitted mocks every recorded outbound dependency of the workload (narrow it with 'mocks'); false mocks nothing. The same switch as the proxymock web Replay tab's 'Mock dependencies' checkbox and the cluster tool's 'mock_enabled'. |
| `mocks` | array | no | action=start: outbound dependency keys to mock, taken verbatim from the cluster tool's action='replay-prepare'. Only applies to a workload replay. Omitting both 'mocks' and 'mock_enabled' mocks every recorded outbound dependency of the workload, which is what makes a replay repeatable - the default of every workload replay path: Speedscale cloud, 'speedctl infra replay', 'proxymock cloud replay', 'proxymock cluster replay start' and the proxymock web Replay tab. List keys in 'mocks' to mock only those, or set 'mock_enabled' to false to mock nothing so the workload reaches its real dependencies. Mocking needs a workload to attach a responder to, so a 'target' replay mocks nothing, and asking one to mock is an error. |
| `namespace` | string | no | action=workloads and start: the Kubernetes namespace of the workload in that cluster. Required for both. |
| `no_mocks` | boolean | no | action=start: mock nothing, the same as mock_enabled=false; kept for existing callers. Refused together with 'mocks' or mock_enabled=true. |
| `report_id` | string | no | action=status and cancel: the report id action='start' returned. |
| `routes` | array | no | action=start: send one inbound slice to its own destination, each entry as SLICE=WORKLOAD, SLICE=NAMESPACE/WORKLOAD, SLICE=NAMESPACE/KIND/WORKLOAD or SLICE=scheme://host:port (an address). Slice keys come from the cluster tool's action='replay-prepare'; each slice may be routed once. Combine with 'workload', which takes every slice not routed here; mutually exclusive with 'target'. The same vocabulary as the cluster tool's 'routes' and the proxymock web Replay tab. Mocks attach to the first non-Service workload route unless 'mock_attach' or 'mock_attach_default' place them elsewhere. |
| `search` | string | no | action=reports: only reports whose name matches this text. |
| `service` | string | no | action=reports: only reports of this service. |
| `snapshot_id` | string | no | action=start: replay a snapshot already in Speedscale cloud instead of pushing the local recordings. action=reports: only reports of this snapshot. action=defaults: the snapshot to find the recording origin and default replay target of. |
| `snapshot_name` | string | no | action=start: display name for the pushed snapshot. Omit for a timestamp. Refused with 'snapshot_id', which pushes nothing. |
| `target` | string | no | action=start: replay against this address instead of a workload. Nothing in the cluster is modified and nothing can be mocked. Mutually exclusive with 'workload' and 'routes'. |
| `test_config` | string | no | action=start: a test config authored in this workspace (proxymock/testconfigs/&lt;name&gt;.json; create and edit one with the test_config tool), or a path to a config JSON file. It is pushed to Speedscale cloud under the same name, then named by id on the replay, so there is no separate push step. The name of any built-in Speedscale config (regression, regression_no_mocks, standard, the performance and chaos configs) is named as-is, as is the id of a test config already in the tenant (for example one created in the dashboard) when no workspace config has that name; neither is pushed. Omit for the built-in regression config. |
| `timeout_seconds` | number | no | action=status with wait=true: how long to wait, in seconds (default 240, at most 600). If the replay is still running when it runs out, call again. |
| `wait` | boolean | no | action=status: poll the report every 5s until it reaches a terminal status (Passed, Missed Goals, Error, Canceled) or 'timeout_seconds' runs out, and list the status changes and new replay events seen along the way. Only reads the report; running out of time never stops the replay. |
| `workload` | string | no | action=start: replay every inbound slice against this workload (the system under test). Mutually exclusive with 'target'. List the options with action='workloads'. |
| `workload_type` | string | no | action=start: kind of 'workload' and of every 'routes' workload: deployment (default), statefulset, daemonset, replicaset, rollout or service. There is no job: the cloud resolves a system under test to a long-running workload or a Service (the cluster tool, which references the object itself, takes job and not service). An unknown kind is refused rather than treated as a deployment, and so is a kind with only a 'target', which has no workload. |

### Browser journeys

#### `browser_journeys`

Run Playwright browser journeys against a frontend, and write and repair them with the frontend's API calls answered from a recording by proxymock mock, so nothing clicked writes to a real system. Needs Node.js, @playwright/test (from the journeys directory or SPEEDSCALE_PLAYWRIGHT_DIR) and its Chromium.

- action=run runs the journeys (journeys-directory, default proxymock/journeys) against the frontend at url and returns each journey's result; the call fails when a journey fails. The frontend's API calls go to the real APIs, so no recording is needed, and capture records the services they reach. mock-from answers them from a recording instead, and a call it cannot answer fails its journey. cluster=true runs the journeys in a generator pod in the cluster the kubeconfig reaches (kube-context, namespace), with url as the cluster reaches the frontend, such as http://frontend.shop:80; it needs the Speedscale operator, and the report stays in the cluster. test-config names a config the journeys sign in with. Use this to run end-to-end journeys; the cluster tool's replay-start with browser takes more settings. Takes a minute or more.
- action=results reads the newest run on this machine again without running anything: each journey's steps, failures, checks and page review findings, with what is accepted since. It looks in the workspace's results, or in 'baseline'.
- action=affected lists which journeys (journeys-directory, default the recording's, else proxymock/journeys) the code changes since a branch can affect, with the reasons, and which they cannot, without running anything. It goes by the source files, API calls and pages each journey reached when it last passed, kept by every replay, and by rules in proxymock/browser-change-rules.json for files such as backend code. since names the branch or commit (default: the pull request's target branch, else origin's default branch), and baseline more runs to read. A journey it cannot judge is listed as run=true. action=run with affected=true runs just those.
- action=record turns a journeys directory into an isolation test of the frontend: the frontend is real and every call it makes is answered from a recording. It runs the journeys (journeys-directory) once against the live frontend (url) and backend through a recorder, with the browser's clock pinned and its randomness seeded so requests that carry the time or a fresh ID repeat exactly, keeps only the API calls in out-directory with the journeys copied to &lt;out-directory&gt;/journeys, writes the workspace test config test-config (isolation on, goals: every journey passes, no call missed the mocks), then replays it with nothing but the frontend reachable. Sign-in comes from the test config named by from. The journeys must pass against the live app first, and their calls reach the real backend, so use a backend the user said is safe to test against. Replay it later with replay_traffic (test_config), in a cluster, or push it as a snapshot. Takes a few minutes.
- action=sessions lists the recording's users, longest first.
- action=create has a model write a journey from a description such as "sign in and open order #2": the model uses the frontend one action at a time, sees which API calls each action made and whether the recording answered them, and the actions that worked become a plain spec ending in the assertions it made. The spec is written to the journeys directory only when it passes a replay against the recording; otherwise the result has the spec and the reason. live=true uses the live backend instead and checks the spec against the calls it made itself, recorded to proxymock/created-&lt;time&gt;: for screens no recording reaches. Set it only when the user said the backend is one to test against; calls that may change data are blocked unless allow-writes, which needs the user's agreement. The page's accessibility tree goes to the model; secrets are filled from JOURNEY_&lt;NAME&gt; environment variables and never sent. With scenarios, a CSV file, the journey runs once for each row and checks prices to the cent. When the description says what an AI chat, an assistant or a search should answer, such as "ask about returns, it should say 30 days", the spec has the answer judged against that, and the result has the verdicts; with live, name the path of the call that asks in reads. Needs model (and model-endpoint for a local server such as Ollama). Takes a few minutes.
- action=discover is for a frontend with no recording yet. It visits the pages by following links only (no button clicks or form submits), records the live API calls they make with proxymock record, and has a model write a test plan of the journeys a user takes to proxymock/journey-plan.md, each with the create command for it. sign-in (a goal such as "sign in as alice@example.com") is reached first so the crawl sees signed-in pages. author=true also writes each planned journey as create does, but with the model clicking and submitting against the live backend so the journey's calls are recorded; set it only when the user said the backend is one to test against, and allow-writes only when they agreed to journeys that change data. Needs model. Takes several minutes, longer with author.
- action=explore follows one recorded user's API calls in order and finds the link, button or form fill that makes each, filling forms with the values the call was recorded with. It writes a spec whose steps wait for those calls and says which calls no action made. Secret fields are read from JOURNEY_&lt;FIELD&gt; environment variables. Takes a minute or two.
- action=heal runs the journeys and, for each that failed because an action's locator lost its element, tries the elements that most resemble it. A replacement is accepted only when the journey makes the same API calls, for the same products and quantities, as the newest replay where it passed, and passes or fails only a business check such as a wrong total; with a CSV, for every row. It returns a patch and never writes the journeys: show the user the diff and let them apply it. It never changes an assertion.
- action=history reads the journey results recent replays kept (the workspace's results, or 'baseline') and returns, per journey, its outcomes in each run, pass and flaky rates, p50 and p95 duration and its most recent failure, the journeys that pass least often first. Use it to tell a new failure from a journey that has been failing or flaking for a while. Each journey has a flake rate (runs passed only on a retry plus flips between passing and failing) and is marked flaky when it passed on a retry or flipped at least twice, and quarantined when a quarantine covers it.
- action=quarantine manages the workspace's browser-quarantine.json: journeys that still run and are reported in every browser replay but cannot fail it, its goals or CI. quarantine-action=list (default), add (journey title, file, optional project, reason, ttl) or release (journey title or quarantine id). Quarantine only when the user agrees, with a reason such as a ticket, and suggest committing the file; a replay with browser no_quarantine checks whether a quarantined journey is fixed.
- action=findings manages the workspace's browser-accepted-findings.json: page review findings (replay with browser-review) that are right as they are, so they no longer count or fail a journey. findings-action=list (default), accept (finding id and reason; found in recent results or 'baseline') or revoke (finding id). Accept only when the user says the text is intended.

Replay the journeys with replay_traffic (browser) through mock_server_start.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** |  |
| `affected` | boolean | no | run: run only the journeys the code changes since 'since' can affect; the output lists the ones left out and why. Not with cluster. |
| `allow-writes` | boolean | no | discover with author, or create with live: also write journeys that change data. Only when the user agreed. |
| `api-host` | string | no | The host the frontend calls, when the recording names another (host or host:port). |
| `author` | boolean | no | discover: also write each planned journey against the live backend. Only when the user said that backend is one to test against. |
| `baseline` | array | no | heal: replay output to find the newest run where each journey passed. history and results: replay output to read. affected: more replay output to read, beside the default. Default: the workspace's results. |
| `block` | array | no | create and discover: URL glob patterns of third-party hosts (tag managers, ad pixels, analytics), such as **/*.linkedin.com/**, aborted in the browser so they are not recorded and their beacons do not count as writes. |
| `cluster` | boolean | no | run: run the journeys in the cluster the kubeconfig reaches instead of on this machine. |
| `description` | string | no | create: what the journey does, such as "sign in and open order #2". Required for create. |
| `file` | string | no | quarantine add: the journey's spec file relative to the journeys root. |
| `finding` | string | no | findings accept and revoke: the finding's id, as the replay reports it. |
| `findings-action` | string | no | findings: list (default), accept or revoke. |
| `from` | string | no | record: the test config the journeys sign in with (storage state, roles, tokens, env), copied into the new one. Default: the built-in regression config. |
| `hint` | string | no | create and discover: notes such as which account to sign in with or pages to leave alone. Never a secret. |
| `in-directory` | array | no | Recording of the browser or of the backend. Default: the proxymock workspace in the working directory. |
| `journey` | string | no | heal: only journeys whose title contains this. quarantine add: the journey's title as history shows it (describe blocks and test title joined with " &gt; "). quarantine release: the title or the quarantine id. |
| `journeys-directory` | string | no | create, discover and explore: where to write specs (default proxymock/journeys). run: the journeys to run (default proxymock/journeys). heal: the journeys to heal (required). |
| `kube-context` | string | no | run with cluster: kubeconfig context to target. Default: the current-context. |
| `limit` | number | no | history: most recent runs to include (default 20, at most 50). |
| `live` | boolean | no | create: use the live backend, record its calls and check the spec against them, instead of answering from a recording. Only when the user said that backend is one to test against. |
| `max-journeys` | number | no | discover: most journeys the plan proposes (default 5). |
| `max-pages` | number | no | discover: most pages the crawl visits (default 25). |
| `mock-from` | array | no | run: answer the frontend's API calls from this recording instead of the real APIs. |
| `model` | string | no | create and discover: the model that plans, such as claude-sonnet-5-5 or qwen3:14b. Required for both. run and record: the model that judges the answers journeys attach as speedscale:answer; without one such a journey fails. With cluster, proxymock asks it from this machine when the run ends. |
| `model-api-key-env` | string | no | create, discover, run and record: the environment variable holding the model's API key (openai, anthropic, azure-openai). |
| `model-endpoint` | string | no | create, discover, run and record: API root of an openai-compatible server, such as http://localhost:11434/v1 for Ollama. |
| `model-provider` | string | no | create, discover, run and record: the provider of model. Default: openai-compatible with model-endpoint, else bedrock. |
| `name` | string | no | create: the spec file name without .spec.ts. Default: from the description. |
| `namespace` | string | no | run with cluster: namespace the journeys' generator runs in. Default: default. |
| `out-directory` | string | no | record: the new recording, such as proxymock/recorded-app. Required for record. |
| `project` | string | no | quarantine add: only in this Playwright project. Default: every project. |
| `quarantine-action` | string | no | quarantine: list (default), add or release. |
| `reads` | array | no | create with live, or discover with author: calls that only read although they do not look like it, so they are not blocked: RPC method names that do not start with a read verb (Get, List, Retrieve, ...), such as ServiceSaturation, and paths of POSTs, such as /api/chat for an AI chat, with * for a part that varies. Check the contract or source first. |
| `reason` | string | no | quarantine add: why, such as a ticket or the flake rate seen. findings accept: why the finding is right as it is (required). |
| `scenarios` | string | no | create: a CSV file with a Scenario column. The journey runs once for each row, takes what differs from the row's columns (such as sku, name, quantity) and checks the order total to the cent (expected_total, or unit_price, quantity, discount_pct, shipping and tax) and whether the button is enabled (checkout: enabled or disabled). |
| `session` | string | no | explore: the recorded session to follow, or a prefix of it. Default: the longest. |
| `sign-in` | string | no | discover: a goal reached before the crawl, such as "sign in as alice@example.com". |
| `since` | string | no | affected, and run with affected: the branch or commit to count changes from. Default: the pull request's target branch, else origin's default branch. |
| `start` | string | no | create, discover and explore: the page the user starts on, relative to the URL. Default: /. |
| `test-config` | string | no | record: the workspace test config to write. Default: &lt;out-directory's name&gt;-isolation. run: the test config the journeys run with, such as one that signs them in. Default: the built-in regression config. |
| `ttl` | string | no | quarantine add: end it by itself after this Go duration, such as 336h. Default: until released. |
| `url` | string | no | The running frontend, such as http://localhost:5173. Required for run, explore and heal. |
| `verify` | boolean | no | record: replay the new recording as the isolation test (default true). |

### Analyze

#### `search_local_traffic`

_Read-only._

Search and filter RRPair (request/response pair) files on the local filesystem. Unlike search_traffic, which queries the Speedscale cloud, this tool reads RRPair files from local directories, so it works on traffic that was just recorded or pulled into the current repository.

Results are sorted newest first and paginated with limit/offset. Pass 'file' to read one of them in full instead. Every result includes the RRPair's file path so you can read it directly, fetch it as an rrpair:// resource, or pass it to compare_rrpair_files.

Subdirectories named 'results' are skipped unless passed directly as an input directory (they contain replay/mock output, not source recordings).

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories containing RRPair files to search. Directories are read recursively. Usually these directories end with 'proxymock' and are contained in the current repository. |
| `direction` | string | no | Optional traffic direction filter: 'in' for inbound requests to the application, 'out' for outbound calls to dependencies. |
| `file` | string | no | Optional path of one RRPair file inside the input directories, as a result lists it. Returns that request and response in full; the filters do not apply. |
| `host` | string | no | Optional host filter (case-insensitive substring), e.g. 'api.example.com'. |
| `limit` | number | no | Maximum results per page (default 20, max 100). |
| `method` | string | no | Optional method/command filter (exact, case-insensitive), e.g. 'GET' or 'POST'. |
| `offset` | number | no | Number of results to skip for pagination (default 0). |
| `query` | string | no | Optional case-insensitive substring matched against each RRPair's URL, headers, and request/response bodies, e.g. 'GetCustomer' or 'error message'. |
| `status` | string | no | Optional response status filter (exact), e.g. '200' or '500'. |

#### `compare_rrpair_files`

_Read-only._

Compare RRPair files to show differences based on their reference relationships.  One RRPair references another when it has the tag 'refUuid' containing the UUID of another RRPair. This tool returns formatted diff output showing differences between recorded and replayed traffic.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in` | array | **yes** | Array of directories or files to compare. Examples: - pass ['dir'] to compare all RRPair files with a reference from the directory 'dir' with each other - pass ['dir1','dir2','dir3'] to compare all RRPair files from the directories 'dir1', 'dir2', and 'dir3' with each other - pass ['rrpair_1.md','rrpair_2.md'] to compare the files 'rrpair_1.md' and 'rrpair_2.md' directly regardless of whether they reference each other or not Directories are read recursively to extract all RRPair files. All RRPairs are added to the same pool and compared based on their relationship, except in the special case when only two files are passed. |
| `verbosity-level` | number | no | Verbosity level for output detail (0=minimal, 1=normal, 2=verbose, 3=very verbose). |

#### `generate_report`

Generate a performance/reliability/security report from a directory of RRPair files. Use this after a replay or mock session to analyze the results: the report scores three pillars (Performance, Reliability, Security), lists per-endpoint latency percentiles, and surfaces security findings.

When a baseline directory is provided the output is a Compare report showing deltas (fixed/regressed/persistent findings) between the baseline and current RRPair sets - ideal for verifying whether a code change broke anything, e.g. baseline=recorded traffic, in-directory=replayed traffic.

The report is written as a directory of small artifacts: digest.md (the markdown summary returned by this tool), one JSON file per section (scope, scores, budgets, performance, reliability, security), fix-prompts/&lt;finding-id&gt;.md with a ready-to-use AI fix prompt per security finding, and deltas.json in compare mode. Read individual section files for detail beyond the digest.

For a SQL-specific view of the same recordings (which queries ran, how the database workload changed between runs), use the sql_report tool.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories containing the RRPair files to report on. Directories are read recursively. Usually these directories end with 'proxymock' and are contained in the current repository. |
| `baseline-directory` | string | no | Optional directory of baseline RRPair files. When set, the output is a Compare report showing deltas between the baseline and the input directories. |
| `out-directory` | array | no | Optional directory to write the report artifacts to. Only the first entry is used. If not provided, the report is written to a temporary directory. Unless otherwise instructed use 'proxymock/report-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. |

#### `sql_report`

_Read-only._

Inventory or compare the SQL workload recorded in RRPair directories. Reads the Postgres, MySQL, SQL Server, Oracle and ClickHouse traffic in the given directories and answers "what SQL did this app run?" and "how did the database workload change between two runs?".

With only in-directory set, returns an inventory: every unique SQL statement with its operation, tables, execution count, latency percentiles, and rows returned or changed per call, ranked busiest-first.

When baseline-directory is also set, returns a comparison (baseline → candidate) that surfaces new/removed/changed statements, execution-count drift (N+1 candidates), latency regressions, DB-time shift by table, and schema changes (CREATE/ALTER/DROP). This is the SQL-focused companion to generate_report.

When the directories also hold recorded inbound requests, the report shows how many statements each inbound endpoint ran per request (matched to requests by time, so approximate when requests overlap) and, in a comparison, flags an endpoint whose statements per request multiplied as a probable per-row N+1. Counts are executions: a prepared statement's parse, describe and bind messages are not counted again.

Statements are fingerprinted: literal values and bind parameters are masked as '?', so the same query with different values counts once and no recorded data values (which may be sensitive) appear in the output. Only Postgres, MySQL, SQL Server, Oracle and ClickHouse traffic contributes; other protocols are ignored.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories containing RRPair files to inventory (or the candidate/newer run when comparing). Read recursively. Usually these end with 'proxymock' and are in the current repository. |
| `baseline-directory` | array | no | Optional baseline (older run) directories. When set, the output is a comparison showing how the input directories' SQL workload changed relative to this baseline, e.g. baseline=recorded traffic, in-directory=replayed traffic, or two recordings of different app versions. |

#### `kafka_report`

_Read-only._

Report the health of the Kafka consumer groups recorded in RRPair directories, from the client side: what a broker cannot see.

For each consumer group: its protocol (classic, or consumer for KIP-848), the assignors its members offered, every member with its client ID, rebalance timeout (max.poll.interval.ms) and session timeout, every rebalance with what started it and how long it took, and every partition the app fetched or committed with its last fetch offset, high watermark, lag, committed offset and commit lag. Also how often each client fetched, polled empty and heartbeat.

Findings, each with its group, topic, partition, offset, count and a detail sentence:

- CONSUMER_LAG: a fetched partition left 10 or more records behind its high watermark
- STUCK_PARTITION: one offset fetched 3 or more times with no commit past it, a poison pill the consumer keeps seeking back to
- POLL_TIMEOUT: a member that went longer than max.poll.interval.ms without polling and left, or was dropped from the group
- OFFSET_RESET: a partition with no committed offset, where auto.offset.reset chose LATEST (records skipped, counted) or EARLIEST
- REBALANCE: a group that rebalanced more than once

Lag covers only the partitions the recorded clients fetched; it is not whole-group lag. The same report is a snapshot's kafka-report.json artifact.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories containing RRPair files with recorded Kafka traffic. Read recursively. Usually these end with 'proxymock' and are in the current repository. |

#### `discover`

_Read-only._

Run the discovery job over recorded RRPair directories: find which inbound message caused each outbound message a service sent.

Use it on a recording of a service that receives a message and passes it on, such as a router, a gateway or a webhook dispatcher, when the traffic has no consistent trace context. The recording must hold that service's inbound and outbound traffic together.

Each cause link joins one inbound message to one outbound message and names the evidence behind it, strongest first:

- propagated: a value in a carrier field on both sides, such as a trace id or a forwarded request-id header
- content: an id from the inbound message, or its whole payload, reappearing in the outbound message
- order: timing alone, which never applies a link

A link is applied when its evidence points to one inbound message. It is recommended, and not treated as fact, when the same value sits on several inbound messages or only timing supports it. A value on more than 4 inbound messages of one endpoint, such as a tenant id, is shared state and ignored; the count is reported.

The report lists each inbound message with the outbound messages it caused, then the recommendations. Each message is named by its method, host and path, with ids in the path shown as &#123;&#125;. Evidence is named by location ("header x-request-id", "request body orderId"); header and body values are never returned. It also counts the actors session linking joined from several session keys.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories containing RRPair files. Read recursively. Usually these end with 'proxymock' and are in the current repository. |

#### `response_diff`

_Read-only._

Compare the HTTP/gRPC response payloads of two recorded runs and report only the differences that matter. First learns which response fields are volatile (timestamps, ids, counters) from within-run evidence, then diffs the paired responses on the remaining stable fields, so a real regression (a total going to 0, a field disappearing, a type change) surfaces while noise is filtered out.

in-directory is the candidate/newer run; baseline-directory is the baseline/older run, e.g. baseline=recorded traffic, candidate=replayed traffic, or two recordings of different app versions. Twins are paired by refUuid then endpoint+sequence.

Findings are classified (value change, magnitude/sign shift, null flip, type change, field added/removed, endpoint added/removed) and ranked with regressions first. This catches content regressions a status-code or latency monitor cannot: a 200 OK whose body silently changed. Only HTTP/gRPC responses are compared; other protocols are skipped. Companion to generate_report.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | **yes** | Directories of RRPair files for the candidate (newer) run. Read recursively. Usually end with 'proxymock' and live in the current repository. |
| `baseline-directory` | array | **yes** | Directories of RRPair files for the baseline (older/expected) run to compare the candidate against. |
| `semantic` | boolean | no | Additionally score each compared response pair's semantic similarity (0..1) over its stable fields and report per-endpoint scores plus an overall divergence rate. Use for prose or LLM-generated responses, where field-level findings can't say whether a change altered meaning. |

#### `detect_drift`

_Read-only._

Find values that drift (vary) across two or more RRPair directories, e.g. a recording vs. a replay, or several replay runs. Returns a JSON DriftReport listing every field whose value changed between sources for the same logical call, with prefilled transform recommendations for stabilizing mock matching. Fields that vary only between requests inside one source (calls served by the same recording, such as per-user headers) are listed separately under withinSetVariation: they do not vary between runs. Covers HTTP and gRPC RRPairs only; other protocols (SQL, Redis, Kafka and the rest) are skipped.

Each source is a directory of RRPair files or a single jsonl file (raw.jsonl from a snapshot, raw_rr.jsonl from a report); the formats can be mixed. Sensitivity controls noise filtering:

- 'permissive': any field that took on more than one value, anywhere
- 'normal' (default): drift sustained across multiple equivalence classes
- 'strict': multiple distinct values across multiple classes

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `sources` | array | **yes** | Two or more RRPair directories (or jsonl files) to compare, relative to the working directory. |
| `sensitivity` | string | no | Drift sensitivity: 'permissive', 'normal' (default), or 'strict'. |

### Tune

#### `recommendations`

Analyze the RRPair (request/response pair) files in a local directory and work the general replay-tuning recommendations the analyzer finds. Select the operation with 'action':

- 'list' (read-only): analyze the directory and list recommendations. Two kinds are returned. transform: mechanical fixes needed for the traffic to replay or mock cleanly: JWT re-signing, timestamp shifting, message-id rotation, data redaction; each carries transform chains. traffic: informational findings about the recorded traffic itself. Each recommendation has a purpose and the list is grouped by it: replay (rewrites the requests a replay sends: credentials, values carried between requests), mocks (changes how the mock server matches requests or what it returns), load (makes concurrent virtual users send distinct requests; not needed for mock matching), dlp (redacts stored traffic; changes replayed requests and can break mock matching), sessions (observe-only; attributes traffic to users), findings (traffic findings; nothing to accept), other. Recommendations that share kind, title and direction (one per endpoint) are listed as one entry with all their ids. Recommendations the user already rejected are filtered out.
- 'accept' (writes blueprint): merge one recommendation's transform chains into the workspace's per-service tuning blueprint on disk by 'id'. No RRPair files are rewritten; replay and mock runs in this workspace apply the blueprint automatically.
- 'reject' (writes state): record the id in the workspace so the recommendation stops appearing in 'list'.

Accept and reject are idempotent and match what the proxymock web UI's Accept/Reject buttons do. Recommendation ids are stable content hashes: the same recommendation keeps its id across analysis runs, so an id from action=list can be passed to accept/reject later.

This is a different id space from the mocks tool, which handles the Mocks-view match-rate fixes.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which recommendations operation to run: 'list' is read-only; 'accept' and 'reject' write workspace state. |
| `in-directory` | array | **yes** | Directory containing RRPair files to analyze. Exactly one directory; the tuning blueprint and rejection state are stored under it. Usually ends with 'proxymock' and is contained in the current repository. |
| `id` | string | no | Recommendation id as returned by action=list. Required for accept and reject. |
| `purpose` | string | no | action=list only. Optional filter: list only recommendations of this purpose. Default is all. |
| `reason` | string | no | action=reject only. 'not_sensitive' when the field holds no sensitive data: for a DLP field classifier recommendation the classifier then stops proposing that field and fields with the same key. 'no_rule_needed' when the data is sensitive but needs no rule; nothing is learned. Omit when unsure: omitted is the same as 'no_rule_needed'. Ask the user before choosing 'not_sensitive'. |
| `type` | string | no | action=list only. Optional filter: 'transform' or 'traffic'. Default is both. |

#### `mocks`

Tune a replay's OUTBOUND mock match rate offline from RRPair files in one workspace. No replay or cluster is needed. Select the operation with 'action':

- 'analyze' (read-only): report how well the replay's outbound requests match the recorded mocks, and list impact-sorted fix recommendations grouped by the filter that would collapse them. Reports two rates over the same denominator: the report rate recorded at replay time and the projected rate with the workspace's active tuning blueprints applied.
- 'accept' (writes blueprint): accept one recommendation by 'id' (from analyze), several by 'ids', or every open one with 'all'=true. Writes a filter-scoped transform into the workspace's per-service tuning blueprint; no RRPair files are rewritten. The response reports the projected-rate movement immediately.
- 'undo' (writes blueprint): remove a previously accepted recommendation by 'id', or several by 'ids'. Idempotent, so accepts and undos can be tried and reverted freely.
- 'similar' (read-only): deep-dive one projected miss ('id'), ranking it against the recorded mock corpus with per-field drift, likely cause, and any pending recommendation. Use it to reason about ambiguous misses before accepting fixes.

The workspace usually comes from 'proxymock cloud pull report &lt;id&gt;', which materializes both analysis sides (snapshot-* and report-* run directories). This is the Mocks-view match-rate loop; it is a different id space from the recommendations tool, which handles general replay-tuning recommendations.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which mocks operation to run: 'analyze' and 'similar' are read-only; 'accept' and 'undo' write the tuning blueprint. |
| `in-directory` | array | **yes** | Exactly one workspace directory holding both analysis sides as run directories (usually snapshot-* and report-*). The tuning blueprint is stored under it. |
| `all` | boolean | no | action=accept only: accept every open recommendation with its default transform (the web UI's 'Accept all'). Recommendations that can give a request that already matches another request's answer (a cause, or an impact that merges recorded answers) are held back and listed. |
| `force` | boolean | no | With all=true: also accept the recommendations accept-all holds back. |
| `id` | string | no | A recommendation id (shaped '&lt;service&gt;\|&lt;target&gt;', with a '#&lt;scope&gt;' suffix when several groups recommend the same target) for action=accept/undo, or a projected-miss id for action=similar. Both are returned by action=analyze. Required for accept (unless ids or all=true), undo (unless ids), and similar. |
| `ids` | array | no | action=accept/undo only: several recommendation ids to accept or undo together, in one analysis. Use instead of id. |
| `max` | number | no | action=similar only: how many nearest candidates to return (default 3). |
| `mock-source` | string | no | Optional run-directory name (or absolute RRPair directory) supplying the recorded mock signatures. Auto-discovered when omitted: the newest snapshot-*/recorded-*/mocked-* run. |
| `request-source` | string | no | Optional run-directory name (or absolute RRPair directory) supplying the outbound requests to check. Auto-discovered when omitted: the newest report-*/replayed-* run. |
| `transform` | string | no | action=accept only: transform type overriding the recommendation's default (e.g. 'constant' to mask). Ignored for URL id-segment fixes, which always wildcard. |

#### `score_replay`

_Read-only._

Score one replay, cloud or local, in one JSON shape. Read-only: nothing is downloaded or written. Call it after every tuning iteration to see whether the snapshot got better.

Returns:

- accuracy: replayed responses that matched the recorded ones (pairs, matched, statusMismatches, bodyMismatches, rate, topFailingEndpoints). Cloud reports also carry the report's own reportSuccessRate.
- matchRate: outbound calls the mocks answered, from the responder status of each call (HIT, MISS, PASSTHROUGH): total, matched, noMatch, passthrough, rate, noMatchRate, passthroughRate, topMissingSignatures, topMissingHosts. Local replays also carry matchRate.analysis, the offline match-rate analysis of the same run with its projected rate under the active tuning blueprints; its reportRate treats passthrough as a non-match, like matchRate.rate.
- goals: the goal verdict and each goal's condition and observed value.
- httpOutput: the test config's httpOutput assertion (the app's outbound HTTP calls against the recording's mocks): status, reason and differences per kind. A local replay is scored from 'mocks_out', the directory the mock server wrote while serving it; without it the replay's own outcome is reported. A cloud report is scored from its http-output-diff.json.
- readiness: the readiness scorecard, a letter A to F (or n/a) per family with the Ready or Not ready verdict and the path to ready. A cloud report carries the grade the analyzer stored; a local replay carries the grade written to replay-verdict.json.
- sources: the file each section was read from. notes: why a section is null.

'input' is one of: a cloud report id already pulled into the workspace (pull it with pull_report first; this tool never downloads), a pulled workspace (its single report), a pulled report's report-&lt;id&gt; run directory, or a local replay output directory holding replay-verdict.json (written by replay_traffic). A local replay's match rate comes from the mocked-* run (the mock server output) that served it: the run whose RRPairs overlap the replay in time, else the latest one started before the replay, else the newest one with a note that the pairing is a guess. Pass 'mock_run' to name it. matchRate.mockRun and mockRunSelection say which run was used and how. Its analysis matches the mocks tool's analyze action.

Pass 'baseline' (another input of any kind) to include its score and per-number deltas, e.g. this iteration against the previous one, or a local run against the cloud run it is tuning toward.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `input` | string | **yes** | A pulled cloud report id, a pulled workspace, a report-&lt;id&gt; run directory, or a local replay output directory holding replay-verdict.json. |
| `baseline` | string | no | Optional second input of any of the same kinds. When set, the result includes the baseline's score and deltas (this score minus the baseline's). |
| `checks` | string | no | Optional JSON file of build, test, static analysis and dependency scan results, graded next to the replay as the Build, Tests, Static analysis and Dependencies readiness families: &#123;"checks": [&#123;"kind": "build\|tests\|static-analysis\|dependencies", "name": "...", "outcome": "pass\|fail\|error", "passed": 0, "failed": 0, "skipped": 0, "coverage": "covers\|does-not-cover", "vulnerabilities": [&#123;"id": "...", "package": "...", "version": "...", "severity": "low\|medium\|high\|critical"&#125;], "fixedIds": ["..."]&#125;]&#125;. Applies to the input, not the baseline. |
| `mock_run` | string | no | Optional mocked-* run directory that served a local input replay, overriding the time-overlap pairing. A path, or a run name inside the workspace. Applies to the input, not the baseline. |
| `mocks_out` | string | no | Optional directory the mock server wrote while it served a local input replay. Scores the test config's httpOutput assertion. Applies to the input, not the baseline. |
| `workspace` | string | no | Directory a bare report id is looked up in: the repo root or its proxymock directory. Defaults to the server's working directory. |

### Author configs

#### `config`

Author and validate Speedscale config against local RRPair files, entirely offline (no Speedscale account, API key, or network). Select the operation with 'action':

- 'filter-test' (read-only): report which RRPairs a filter rule keeps versus drops. Matches the engine the forwarder uses: an RRPair that matches the filter is dropped, one that does not is kept.
- 'transform-test' (read-only): preview what a transform config would change - per-chain match counts, how many RRPairs change, and the before/after of a sampled RRPair. Matches the engine the cloud snapshot Transforms tab and proxymock web use.
- 'transform-apply' (writes files): write transformed copies of the RRPairs to 'out-directory', mirroring the input layout. Input files are never modified.

The 'config' is the same JSON document 'proxymock cloud pull/push filter|transform' read and write, so a rule authored locally round-trips to and from Speedscale Cloud. To write only the RRPairs a filter keeps, use the 'proxymock filter apply' CLI command.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which config operation to run: 'filter-test' and 'transform-test' are read-only previews; 'transform-apply' writes transformed copies to out-directory. |
| `config` | string | **yes** | Path to a filter/transform config JSON file, or the id of a config pulled with 'proxymock cloud pull filter\|transform'. A filter id resolves against the workspace's proxymock/filters/ directory (from the first in-directory), where the proxymock web filter editor also saves rules. |
| `in-directory` | array | **yes** | Directories or RRPair files to read, relative to the working directory. Directories are read recursively. |
| `out-directory` | array | no | Required for 'transform-apply': directory to write transformed copies to (must be outside the input directories). Only the first entry is used. Ignored by the read-only actions. Unless otherwise instructed use 'proxymock/transform-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. |

#### `test_config_inspect`

_Read-only._

Read-only inspection of workspace test configs, with no account required. Actions: list (workspace and built-ins), show (id), meta (field types, defaults and supported run paths; optional section/path_prefix), validate (saved id or unsaved config document). Never creates, changes or deletes files. Use test_config for create/set/delete.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Read-only action: list, show, meta or validate. |
| `config` | object | no | validate: an unsaved complete TestConfig JSON document to check without writing. |
| `id` | string | no | show: the config id; validate: the saved config to check or the id to check an unsaved config under. |
| `in_directory` | string | no | The proxymock workspace: the repo directory holding proxymock/, the proxymock directory itself, or a recording inside it. Defaults to the working directory. Pass the same directory as 'in_directories' on the replay that uses the config. |
| `path_prefix` | string | no | meta: only fields whose path starts with this, e.g. 'responder.' or 'cluster.responder'. |
| `section` | string | no | meta: only fields in this editor section ('none' is the identity fields). |

#### `test_config`

Use test_config_inspect for independently permissionable read-only list/show/meta/validate. Use this tool to create, change or delete workspace configs.

Author, inspect, validate and delete the test configs of a proxymock workspace (files in &lt;workspace&gt;/proxymock/testconfigs/&lt;id&gt;.json, each one complete TestConfig as Speedscale cloud stores it). Works offline with no Speedscale account. The same rules as the proxymock web test config editor apply, and files written here open unchanged in it.

A test config controls how a replay runs: load stages, responder replicas and resources, chaos, goals and assertions. Workflow:

1. action='meta' with a 'section' or 'path_prefix' to find the field paths you need, their types and defaults, and which run paths (local/cluster/cloud) honour them.
2. action='create' with a new 'id': copies the built-in 'regression' config unless 'from' names another config or 'config' supplies a whole document.
3. action='set' with 'fields', a map of field path to value, e.g. &#123;"responder.numReplicas": 3, "cluster.responderResources.limits.cpu": "2"&#125;. Unknown and deprecated paths are refused with the path named; a null value removes a field.
4. Pass the id as 'test_config' to replay_traffic (a replay on this machine), to the cluster tool (action='replay-start') or to the cloud_replay tool (action='start'). Fields the chosen run path does not honour are reported rather than silently dropped.

Other actions: 'list' (workspace configs plus every read-only built-in Speedscale config, 'regression' first), 'show' (one config with warnings and validation problems), 'validate' (check a saved config by 'id' or an unsaved 'config' document without writing), 'delete' (remove a workspace config; requires confirm=true).

The built-in 'regression' and the other Speedscale default names are reserved (case-sensitive): they can be shown and copied, never created, changed or deleted. 'protected' can never be set. create and set refuse to write a config with validation problems (for example a resource quantity Kubernetes would reject) and name each problem.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | list, show, meta and validate are read-only; create and set write a workspace file; delete removes one. |
| `config` | object | no | create, validate: a complete TestConfig JSON document. Parsed strictly: an unknown field is an error naming the field. |
| `confirm` | boolean | no | delete: must be true; delete refuses without it. |
| `fields` | object | no | set: map of dotted field path to new value, e.g. &#123;"responder.numReplicas": 3, "generator.stages": [...]&#125;. List entries are not addressable; set the whole list. null removes the field. |
| `force` | boolean | no | create: replace an existing workspace config with the same id instead of refusing. |
| `from` | string | no | create: the config to copy, a workspace config id or any built-in Speedscale config name ('regression' is the default). Cannot be combined with 'config'. |
| `id` | string | no | show, create, set, delete: the config id (its file name without .json; letters, digits, '.', '_' or '-'). validate: the saved config to check, or the id to check an unsaved 'config' under. |
| `in_directory` | string | no | The proxymock workspace: the repo directory holding proxymock/, the proxymock directory itself, or a recording inside it. Defaults to the working directory. Pass the same directory as 'in_directories' on the replay that uses the config. |
| `path_prefix` | string | no | meta: only fields whose path starts with this, e.g. 'responder.' or 'cluster.responder'. |
| `section` | string | no | meta: only fields in this editor section ('none' is the identity fields). |

#### `dlp`

Author and validate DLP (data loss prevention) redaction rules against local RRPair files, entirely offline (no Speedscale account, API key, or network). The redaction pipeline is identical to what 'proxymock record --dlp-config' applies at capture time, so this reports exactly what a live recording would redact. Select the operation with 'action':

- 'test' (read-only): report what a DLP config would redact without modifying any file - per-location match counts and the file and location of each match. Set 'show-redacted' to a single RRPair file to print its full before/after redaction instead of the summary.
- 'apply' (writes files): write redacted copies of the RRPairs to 'out-directory', mirroring the input layout. Input files are never modified.

The 'config' is the same JSON document 'proxymock cloud pull/push dlp' read and write, so a rule authored locally round-trips to and from Speedscale Cloud.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which DLP operation to run: 'test' is a read-only report; 'apply' writes redacted copies to out-directory. |
| `config` | string | **yes** | Path to a DLP config JSON file, or the id of a rule in the workspace's proxymock/dlprules/ directory (resolved from the first in-directory), where the proxymock web DLP editor and 'proxymock cloud pull dlp' save rules. |
| `in-directory` | array | **yes** | Directories or RRPair files to read, relative to the working directory. Directories are read recursively. |
| `out-directory` | array | no | Required for 'apply': directory to write redacted copies to (must be outside the input directories). Only the first entry is used. Ignored by 'test'. Unless otherwise instructed use 'proxymock/redacted-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. |
| `show-redacted` | string | no | For 'test' only: path to a single RRPair file to print its full before/after redaction instead of the summary. |

### Edit traffic

#### `edit_rrpair`

Edit an HTTP RRPair markdown file: request or response body and headers, response status code, and duration metadata. Content-Length is recomputed after body edits and the file is rewritten atomically.

Use this to fix stale recorded data before mocking or replaying, e.g. after search_local_traffic or compare_rrpair_files points you at the file. Relative and absolute paths are accepted; both must resolve inside the working directory. Only existing .md RRPair files are editable.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `file` | string | **yes** | Relative or absolute path to the .md RRPair file. |
| `body` | string | no | The new body content as a UTF-8 string. For binary content prefix with 'base64:' followed by standard base64. An empty string clears the body. |
| `duration-ms` | number | no |  |
| `headers` | object | no | Header names mapped to a string or array of strings. A null value deletes the header. Names are matched case-insensitively and stored lowercased, so the same header cannot be listed twice under different casing. |
| `side` | string | no | Side whose body or headers to edit. Required when body or headers is supplied. |
| `status-code` | number | no | Response status code. The reason phrase is derived from it, so a custom phrase cannot be stored. |

#### `delete_rrpairs`

Delete RRPair files from the local workspace by explicit path list. There are no wildcard or directory deletes: every file to remove must be named individually, and each file must decode as a valid RRPair before it is deleted.

Paths that fail validation are reported as skipped with a reason and do not abort the rest of the batch. Use search_local_traffic to find the files first.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `files` | array | **yes** | Paths of the .json or .md RRPair files to delete, relative to the working directory. |

### Protobuf schemas

#### `protos`

Read recorded protobuf and gRPC bodies with their real field and enum names, using the .proto schemas in the workspace's proxymock/protos/ directory.

Recorded protobuf bodies are stored as field-number JSON ("1:LEN", "3:I64": 4632304060471443456), which hides names, enum values and doubles. With the service's .proto in proxymock/protos/, action=check returns each body as named JSON ("account_id": "acct-1001", "amount": 50.5). Prefer it over reading the .md file whenever an RRPair carries protobuf or gRPC.

Actions:

- list: the schemas in proxymock/protos/, their services and gRPC methods, and any file that failed to compile.
- check: for each RRPair file or directory in 'files', the message type each protobuf body resolves to (by gRPC method path, or a Content-Type proto= parameter), the body as named JSON (show=named, the default) or protoscope text (show=protoscope), and the fields that did not match the schema. A body with no schema says why and is shown as protoscope.
- add: copy the .proto files, directories, zips or descriptor sets in 'files' into proxymock/protos/, with every file they import (found under the input or on proto-path), so the workspace compiles on its own. Nothing is written unless every input compiles. Existing files with other content are only replaced with force=true.
- map: for protobuf sent over plain HTTP, whose path and Content-Type do not name its message, add a rule to proxymock/protos/mappings.json naming the request and/or response type of calls matching 'path' (a glob; a trailing /** matches anything below), optionally only for 'host' and 'method'. A rule with the same host, method and path is replaced. The types must be declared by a schema in proxymock/protos/.
- unmap: remove the rule with that host, method and path.

The mapping is read-only: check never changes a recording, and the field-number JSON stays the form transforms and edit_rrpair address.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | list, check, add, map or unmap. |
| `files` | array | no | check: RRPair files or directories of them. add: .proto files, directories of .proto files, zips or descriptor sets. Relative to the working directory. |
| `force` | boolean | no | add: replace files in proxymock/protos/ that have other content. Defaults to false. |
| `host` | string | no | map, unmap: glob the request host must match. Empty matches any host. |
| `method` | string | no | map, unmap: HTTP method the request must use. Empty matches any method. |
| `path` | string | no | map, unmap: glob the request path must match, such as /v1/orders/** . |
| `proto-path` | array | no | Directories to resolve imports from that proxymock/protos/ does not hold, like protoc -I. Relative to the working directory. |
| `request` | string | no | map: full message name of the request body. |
| `response` | string | no | map: full message name of the response body. |
| `show` | string | no | check: named (default; JSON with .proto field names when a schema matched, else protoscope) or protoscope (the exact wire data, with field names as comments when a schema matched). |

### Convert

#### `generate`

Turn an OpenAPI or protobuf specification or a GraphQL schema into local RRPair files. Parses an OpenAPI 3.0+ spec (JSON or YAML) or a .proto file and writes one or more RRPair files per endpoint with realistic synthesized data. Runs entirely locally with no Speedscale account.

For a .proto spec each unary RPC becomes a gRPC over HTTP/2 RRPair, the same shape proxymock records, so the mock server and replay serve it unchanged. Streaming RPCs are listed as skipped. Include and exclude patterns match /package.Service/Method, and tag-filter does not apply. Pass proto-path when the .proto imports files outside its own directory.

A GraphQL schema (SDL in .graphql/.graphqls/.gql, an introspection JSON file, or an http(s) URL to introspect) yields one named operation per root query and mutation field, POSTed to a single endpoint, with variables for its required arguments. Include and exclude patterns match query.&lt;field&gt; and mutation.&lt;field&gt;; subscriptions are listed as skipped.

Use 'direction' to pick what to emit:

- outbound (default): OUTBOUND mock definitions. Serve them with 'mock_server_start' (proxymock mock) to stand up a mock of the spec's API, or use them as dependency mocks during 'replay_traffic'.
- inbound: INBOUND test definitions. Drive them at a running implementation of the spec with 'replay_traffic' (proxymock replay).
- both: an inbound test and an outbound mock per endpoint.

Returns the number of RRPair files generated and the output directory, plus any inbound tests that still send placeholders and any GraphQL operations that were skipped.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `spec` | string | **yes** | Path to the OpenAPI 3.0+ specification file (JSON or YAML), .proto file, or GraphQL schema (SDL or introspection JSON), relative to the working directory, or an http(s) URL of a GraphQL endpoint to introspect. The type is detected from the file. |
| `out-directory` | string | **yes** | Directory to write the generated RRPair files to, relative to the working directory. |
| `direction` | string | no | Which RRPairs to generate: 'outbound' (mocks for the mock server, default), 'inbound' (tests for replay), or 'both'. |
| `examples-only` | boolean | no | Only generate responses that have an explicit example in the spec, skipping schema-synthesized ones. Defaults to false. |
| `exclude-paths` | string | no | Comma-separated path patterns to exclude; matching endpoints are skipped. For a .proto, /package.Service/Method globs; for GraphQL, operation globs. |
| `host` | string | no | Override the host recorded on generated requests. Defaults to the host from the spec's server URL or GraphQL schema URL, else localhost. |
| `include-optional` | boolean | no | Include optional schema properties (proto fields declared optional) in generated request/response bodies. Defaults to false. |
| `include-paths` | string | no | Comma-separated path patterns to include; only matching endpoints are generated. For a .proto, /package.Service/Method globs such as /orders.v1.Orders/*; for GraphQL, operation globs such as query.* or mutation.createUser. |
| `path` | string | no | URL path generated GraphQL requests are POSTed to. Defaults to /graphql, or the path of a schema URL. Ignored for OpenAPI and .proto specs. |
| `port` | number | no | Override the port recorded on generated requests. Defaults to the port from the spec, or 80/443. |
| `proto-path` | array | no | Import roots for a .proto spec, relative to the working directory, like protoc -I. The spec's own directory is always searched. |
| `tag-filter` | string | no | Only generate endpoints carrying one of these OpenAPI tags (comma-separated). Rejected for a .proto spec or GraphQL schema, which have no tags. |

#### `variations`

Write bad-input copies of recorded inbound requests, which the service must refuse, as a new recording. Each changes one thing: no-auth (credential removed), other-user (another recorded user's credential on a resource with an id in the path, a broken object-level authorization check), type (a body field's JSON type flipped), and with an OpenAPI spec missing-field, boundary and enum. One recorded request per endpoint is the base, so the rest of each request stays real.

Replay the output with replay_traffic, the dependencies mocked with mock_server_start, and fail-if ["requests.response-match-pct &lt; 100"]. A variation passes when the service answers any 4xx; it fails when accepted, answered with a 5xx, or refused only after the service called a dependency to write. Failures land in replay-failures/ with a next step. Do not pass a test config: its status assertions compare with the recorded status exactly. Variations close the negative and auth cases of a test_plan plan.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `in-directory` | array | no | Recordings to make the variations from. Default: the proxymock workspace in the working directory. |
| `kinds` | array | no | Kinds to write: no-auth, other-user, type, missing-field, boundary, enum. Default: all. |
| `out-directory` | string | no | Where to write them. Default: proxymock/variations. |
| `spec` | string | no | For missing-field, boundary and enum. Defaults to the workload's spec in proxymock/applications/ when there is one. |

#### `import_traffic`

Convert a third-party traffic capture into local RRPair files that proxymock can mock and replay. This is the INBOUND direction: an external artifact becomes RRPairs on disk. Runs entirely locally with no Speedscale account.

Choose the format that matches the source artifact:

- aiperf: Mooncake JSONL payload/messages or a Speedscale bundle, tested with AIPerf v0.13.0. Requires dataset-type=mooncake_trace and base-url. Standalone requests have unmeasured response accuracy; only verified bundle companions restore response-backed tests/mocks. Live/delta modes are rejected.
- postman: a Postman collection JSON file (v2.1). Every request becomes an inbound test; requests with a saved example response also become outbound mocks.
- har: a HAR (HTTP Archive) JSON file. Every entry becomes an inbound test and, because HAR carries the response, an outbound mock. Set mocks-only for a browser DevTools HAR whose calls should be answered as mocks behind Playwright journeys.
- goreplay: a GoReplay capture file (.gor). Every request becomes an inbound test.
- wiremock: a WireMock project directory or .zip. Every stub mapping becomes an outbound mock.
- http-wire: a directory or .zip of raw HTTP wire-format files (Req&lt;n&gt;.txt / Res&lt;n&gt;.txt). Every request/response pair becomes an outbound mock.

Returns the number of tests and mocks written and a sample of the RRPair file paths. To go the other way (RRPairs to a third-party format) use export_traffic.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `format` | string | **yes** | Format of the source artifact: 'postman', 'har', 'goreplay' (single file), 'wiremock', 'http-wire' (directory or .zip), or 'aiperf' (JSONL or bundle directory). |
| `source` | string | **yes** | Path to the input artifact, relative to the working directory. A file for postman/har/goreplay; a directory or .zip for wiremock/http-wire; JSONL or a bundle directory for aiperf. |
| `base-url` | string | no | AIPerf only: required destination HTTP/S origin. |
| `dataset-type` | string | no | AIPerf only: required explicit input dataset type. |
| `dry-run` | boolean | no | AIPerf only: preview without writing files. |
| `endpoint` | string | no | AIPerf only: destination chat/completion path override. |
| `mocks-only` | boolean | no | har only: write only the outbound mocks, for a HAR of the calls a client made (for example a browser DevTools HAR) rather than requests to replay. |
| `model` | string | no | AIPerf only: fill missing request models. |
| `out-directory` | string | no | Directory to write RRPair files to. Defaults to ./proxymock/imported-&lt;source-name&gt;. |
| `service-name` | string | no | Service name recorded on all imported RRPairs. Defaults to 'localhost'. |
| `target-host` | string | no | wiremock/http-wire only: hostname recorded on each imported mock (for http-wire, a fallback when the request has no Host header). |
| `target-port` | number | no | wiremock/http-wire only: port recorded on each imported mock. Defaults to 80. |

#### `export_traffic`

Convert local RRPair files into a third-party format. This is the OUTBOUND direction: recorded RRPairs on disk become an artifact another tool can consume. Runs entirely locally (file output only, no publishing to any service).

Choose the target format:

- aiperf: Mooncake payload JSONL / versioned Speedscale bundle, tested with AIPerf v0.13.0. Preserves duplicates and sessions. Select dependency calls with direction=out. Preview with dry-run. Headers carrying credentials are stripped; mask body/query secrets before exporting.
- postman: a Postman collection JSON file, for driving requests from Postman.
- bruno: a native OpenCollection 1.0 YAML directory, verified with Bruno CLI 4.3.0. Open it in Bruno and select the local environment. Credential headers become empty placeholders; review/mask body and query secrets before exporting.
- k6: a k6 load-test JavaScript file.
- locust: a Python locustfile for HTTP load testing. Run with --host to target the test deployment.
- gatling: a Gatling simulation Java file.
- datadog-synthetics: a Datadog Synthetics test bundle written to disk (local files only; this tool never publishes to Datadog).

Reads RRPair files from one input directory and writes an output file or collection directory. To go the other way (a third-party artifact to RRPairs) use import_traffic.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `format` | string | **yes** | Format to export to: 'postman', 'k6', 'gatling', 'locust', 'bruno', 'datadog-synthetics', or 'aiperf'. |
| `in-directory` | string | **yes** | Directory of recorded RRPair files to export, relative to the working directory (read recursively). |
| `base-url` | string | no | Bruno only: replace recorded origins with an HTTP/S origin in the local environment. |
| `direction` | string | no | AIPerf only: traffic direction; defaults in. |
| `dry-run` | boolean | no | AIPerf only: validate and preview without writing. |
| `endpoint` | string | no | AIPerf only: select an exact chat/completion path. |
| `inbound-only` | boolean | no | Bruno only: defaults true; set false to include outbound HTTP/S calls. |
| `include-responses` | boolean | no | AIPerf only: include native companions; defaults true for bundles. |
| `limit` | number | no | Bruno/AIPerf: maximum exported requests in recorded order; 0 or -1 means unlimited. |
| `out` | string | no | Output file or directory. AIPerf defaults to ./aiperf-bundle; Bruno defaults to ./bruno (native collection); other defaults: collection.json, k6.js, LoadSimulation.java, locustfile.py, or a datadog-synthetics-&lt;dir&gt; bundle. |
| `overwrite` | boolean | no | Bruno only: explicitly replace a previous proxymock collection, including local edits. Defaults false. |
| `scheme` | string | no | Bruno only: override the recorded URL scheme. |
| `secret-headers` | string | no | Bruno/AIPerf: comma-separated additional credential header names to replace with empty placeholders. Authorization/Cookie are always replaced. |
| `service` | string | no | Bruno/AIPerf: export requests for this service or host. |
| `standalone` | boolean | no | AIPerf only: write request-only JSONL; defaults to a bundle. |

### Cloud

#### `pull_remote_recording`

Pull traffic from a remote service, including backend dependencies. Can accept either just a service (defaults to last 5 minutes) or full filter parameters like search_traffic.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `service` | string | **yes** | The service to capture traffic from. You may be able to determine this by inspecting the application code, or you may need to ask the user. |
| `out-directory` | array | **yes** | Directories to store the recorded traffic. It is a recording like one from record_traffic_start, so name it the same way and the mock, replay and tuning tools find it. Unless otherwise instructed use 'proxymock/recorded-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. |
| `end-time` | string | no | Optional end time for the time range filter in RFC3339 format (e.g., '2024-01-01T23:59:59Z'). If not provided, defaults to now. |
| `filter-query` | string | no | Optional human-readable filter query string to further filter traffic. Examples: - Filter by method: '(method IS "GET")' - Filter by status: '(status IS "200")' - Filter by URL: '(url CONTAINS "/api/users")' - Filter by cluster: '(cluster IS "production")' - Filter by namespace: '(namespace IS "default")' - Filter by session: '(session IS "session-id-value")' - Text search in request/response bodies: '(text CONTAINS "error message")' - Text search with regex: '(text REGEX "user-[0-9]+")' - Request body JSON match: '(reqbodyjson IS "&#123;\"body\": &#123;\"field\": \"value\"&#125;, \"ignore_keys\": [\"timestamp\"]&#125;")' - Request JSON field: '(req_json[field.path] CONTAINS "value")' - Response JSON field: '(resp_json[field.path] CONTAINS "value")' - Combine filters: '(method IS "GET") AND (status IS "200")' |
| `snapshot-name` | string | no | Optional custom name for the snapshot. If not provided, defaults to '&#123;service&#125;-&#123;timestamp&#125;'. |
| `start-time` | string | no | Optional start time for the time range filter in RFC3339 format (e.g., '2024-01-01T00:00:00Z'). If not provided, defaults to 5 minutes ago. |

#### `pull_report`

Pull a Speedscale cloud replay report AND the snapshot it was generated from into a local workspace, the equivalent of 'proxymock cloud pull report &lt;id&gt;'.

The report's artifacts land in the workspace reports/&lt;id&gt;/ directory, its RRPairs (carrying the HIT/MISS mock-match verdicts) in &lt;out-directory&gt;/report-&lt;id&gt;/ and the source snapshot's recorded traffic in a sibling snapshot-&lt;id&gt;/: exactly the two sides the mocks tool needs, so this tool is step one of the mock match-rate tuning loop: pull_report -&gt; mocks action=analyze -&gt; mocks action=accept -&gt; repeat.

Report ids come from the Speedscale dashboard's report URL, or from the user. Requires Speedscale cloud credentials (run 'proxymock init' once to register). Distinct from pull_remote_recording, which records fresh traffic by service and time range rather than fetching an existing replay report.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `report-id` | string | **yes** | The report's id, e.g. c54ae6fc-947a-4991-a9c1-4d7c32e00b9a. |
| `out-directory` | array | **yes** | Workspace directory the report-&lt;id&gt;/ and snapshot-&lt;id&gt;/ trees are created under. Unless otherwise instructed use 'proxymock/pulled-&lt;date&gt;' where &lt;date&gt; is the output from the command 'date +%Y-%m-%d_%H-%M-%S', or something similar. |

#### `search_traffic`

_Read-only._

Search for RRPairs (request/response pairs) in recorded traffic using filters. Returns a list of matching traffic based on the filter criteria. Requires both service name and time range.

This tool is useful when doing investigations into issues with live systems such as requests with non-200 status codes.

You should:

1. Get the basic set parameters of service name and time range and optionally a cluster/namespace to start investigating the data.
2. Get additional filters such as a status code or url to filter down to the right set of traffic to investigate.
3. Use these filters to create a snapshot of the investigation scenario with the pull_remote_recording tool and use a snapshot name relevant to the original investigation query.
4. Use the rrpair resources pulled to the local filesystem to isolate the issue and map the request bodies and responses to specific areas in the source code.
5. Try to create unit test cases based on the rrpair data.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `service` | string | **yes** | Filter traffic by service name |
| `start-time` | string | **yes** | Start time for the time range filter in RFC3339 format (e.g., '2024-01-01T00:00:00Z') |
| `end-time` | string | **yes** | End time for the time range filter in RFC3339 format (e.g., '2024-01-01T23:59:59Z') |
| `filter-query` | string | no | Optional human-readable filter query string to further filter traffic. Examples: - Filter by method: '(method IS "GET")' - Filter by status: '(status IS "200")' - Filter by URL: '(url CONTAINS "/api/users")' - Filter by cluster: '(cluster IS "production")' - Filter by namespace: '(namespace IS "default")' - Filter by session: '(session IS "session-id-value")' - Text search in request/response bodies: '(text CONTAINS "error message")' - Text search with regex: '(text REGEX "user-[0-9]+")' - Request body JSON match: '(reqbodyjson IS "&#123;\"body\": &#123;\"field\": \"value\"&#125;, \"ignore_keys\": [\"timestamp\"]&#125;")' - Request JSON field: '(req_json[field.path] CONTAINS "value")' - Response JSON field: '(resp_json[field.path] CONTAINS "value")' - Combine filters: '(method IS "GET") AND (status IS "200")' |

#### `snapshot`

Work traffic snapshots stored in Speedscale cloud, or in the customer's own object-store bucket. Select the operation with 'action':

- 'push' (uploads): publish local RRPair (request/response pair) directories as one named snapshot. Every RRPair under the given directories is consolidated and uploaded, making the traffic available to teammates, CI replays, and (in cloud) the dashboard. Curate the directories first; optionally pass 'sample' to keep only a deterministic fraction (whole sessions) so a large recording fits under the snapshot limit. Active tuning blueprints in the workspace are uploaded with the snapshot, so recommendations accepted via recommendations travel with the traffic. Returns the new snapshot id and its location.
- 'list' (read-only): list snapshots, newest first, optionally narrowed by 'search', 'service', and 'tag'. Use it to find a snapshot id for pull_remote_recording, or to confirm a push landed.
- 'pull' (downloads): fetch a stored snapshot back into local RRPair files that proxymock can search, mock, and replay. Requires 'snapshot_id'.
- 'delete' (destructive): remove a stored snapshot. Requires 'snapshot_id' and 'confirm'=true. This is the only operation that deletes stored traffic; push, pull, and list never do.

Destination: by default every action targets Speedscale cloud and needs Speedscale credentials (run 'proxymock init' once to register). Set 'bucket' to target the customer's own object store instead. That path never contacts Speedscale, takes credentials from the standard AWS environment chain, and works without a Speedscale account. Bucket snapshots are not analyzed by the cloud, so replay them locally rather than in-cluster.

Retention in a bucket is the customer's: objects are written only under 'bucket_prefix', nothing is deleted except by an explicit 'delete', and a lifecycle policy they set is the only thing that expires a snapshot. A pull whose objects are no longer complete fails before downloading anything rather than producing a partial snapshot.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which snapshot operation to run: 'push' uploads local RRPairs; 'pull' downloads a stored snapshot; 'list' is read-only; 'delete' removes a stored snapshot. |
| `bucket` | string | no | Store snapshots in this named bucket instead of Speedscale cloud. For bucket_provider=gcs, use Google Application Default Credentials; bucket_from_cluster can discover the bucket. S3 uses the AWS credential chain or bucket_from_cluster. No Speedscale account is needed. |
| `bucket_from_cluster` | boolean | no | Discover a bucket through kubeconfig. Native GCS reads only ConfigMaps and uses local Google Application Default Credentials with separate snapshot permissions. The cluster traffic reader is read-only. Omit this and bucket to use Speedscale cloud. |
| `bucket_namespace` | string | no | Namespace to search for native GCS collectors. |
| `bucket_prefix` | string | no | Base key prefix for snapshots in the bucket. Defaults to "speedscale/". Everything proxymock writes or deletes stays under this prefix. |
| `bucket_provider` | string | no | Storage provider: s3 or native gcs using Google Application Default Credentials |
| `confirm` | boolean | no | action=delete only (required there): must be true. Deleting a snapshot cannot be undone, so it is never inferred. |
| `destination` | string | no | Native GCS destination ID; required when discovery finds multiple exporters. |
| `force` | boolean | no | action=pull only. The snapshot carries test configs; when one already exists in the workspace and differs, it is overwritten only with force=true. Without it nothing is written for that config and the call returns an error naming the file. |
| `in-directory` | array | no | action=push only (required there): directories containing the RRPair files to publish. Read recursively; all RRPairs are consolidated into a single snapshot. |
| `kube_context` | string | no | Which cluster to discover the bucket from. Defaults to your current kubeconfig context. Only used with bucket_from_cluster. |
| `limit` | number | no | action=list only. Maximum snapshots to return (default 20, max 100). |
| `max_rrpairs` | number | no | action=push only. Optional: if the traffic exceeds this many RRPairs, narrow the push to a representative contiguous time window that fits (keeping the operation mix), instead of sampling. Composes with 'sample' (window crops time, sample thins within). Omit for no limit. |
| `name` | string | no | action=push only. Optional display name for the snapshot in the dashboard. |
| `out-directory` | string | no | action=pull only. Workspace directory to expand the snapshot into. Defaults to ./proxymock. |
| `region` | string | no | Region of the bucket. Defaults to the AWS SDK configuration (AWS_REGION). |
| `s3_endpoint_url` | string | no | Custom endpoint URL for an S3-compatible store (MinIO, DigitalOcean Spaces, GCS S3-interop). Leave empty for AWS S3. |
| `s3_force_path_style` | boolean | no | Use path-style addressing (bucket in the path, not the host). Often required for MinIO and other S3-compatible stores. |
| `sample` | string | no | action=push only. Optional: keep only a deterministic fraction of the traffic so a large recording fits under the snapshot limit. Whole sessions are kept or dropped together (sessionless RRPairs fall back to per-pair). Accepts a percentage ("20%"), a fraction ("1/5"), or "1 in 5". Omit to push everything. |
| `search` | string | no | action=list only. Optional search term matched against snapshot names. |
| `service` | string | no | action=list only. Optional filter: only snapshots containing traffic for this service. |
| `snapshot_id` | string | no | action=pull and action=delete only (required there): the id of the stored snapshot, as returned by action=list. |
| `tag` | string | no | action=list only. Optional filter: only snapshots with this build tag. |

### BYOC bucket

#### `pull_byoc_bucket`

Pull historical traffic from the customer's OWN BYOC object-store bucket (S3, S3-compatible, native Google Cloud Storage, or Azure Blob Storage) into local RRPair files that proxymock can search, mock, and replay. Runs locally with no Speedscale account. storage-provider=s3 uses the AWS credential chain (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_PROFILE). storage-provider=gcs uses the native GCS API with Google Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS, gcloud auth application-default login, or an attached identity); HMAC keys are not needed. storage-provider=azureblob uses Azure identity (az login or workload credentials) with azure-account-url, or AZURE_STORAGE_CONNECTION_STRING in the server environment. With bucket-from-cluster=true, the dedicated reader uses its own Google identity; credentials remain in the cluster. Use list-buckets=true to discover destinations and select destination when multiple exporters exist.

This is distinct from pull_remote_recording, which pulls from Speedscale-managed cloud. Use this tool when the traffic lives in the customer's own bucket, for example a BYOC deployment where the in-cluster OTel collector's awss3 exporter writes OTLP-JSON objects under the "byoc/" prefix.

To find out what is there first, set list-services=true with from/to: it returns the services with traffic in that window without writing files. Then pull with service and namespace.

Narrow the pull with a time window (from/to) and filters (service, namespace, status, trace-id, or a full filter expression) so you download only what you need. Returns the import summary: RRPair files written, keys scanned, objects downloaded, and malformed records skipped.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `access-mode` | string | no | Native GCS: adc uses local Google credentials; cluster reads through the dedicated reader without exporting credentials. |
| `azure-account-url` | string | no | Azure provider only: HTTPS account URL without container or credentials. Defaults to AZURE_STORAGE_ACCOUNT_URL. |
| `bucket` | string | no | Name of the object-storage bucket that holds the BYOC traffic. |
| `bucket-from-cluster` | boolean | no | Native GCS: discover the collector destination and use its dedicated cluster reader by default. |
| `bucket-namespace` | string | no | Namespace containing the collector; limits discovery to namespaced RBAC. |
| `destination` | string | no | Exact destination ID returned by list-buckets; required when multiple destinations exist. |
| `filter` | string | no | Speedscale traffic filter string, for example '(service IS "checkout") AND (status IS "500")'. Overlapping criteria override the convenience filters below. |
| `from` | string | no | Start of the time window when the filter has no timerange, for example now-15m or 2026-06-12T18:00:00Z. Defaults to now-1h. |
| `kube-context` | string | no | Kubernetes context for native GCS discovery and reader access. |
| `limit` | number | no | Maximum number of matched RRPairs to write. 0 (default) means unlimited. |
| `list-buckets` | boolean | no | Native GCS: list active collector destinations without importing traffic. |
| `list-services` | boolean | no | List the services with traffic in the from/to window instead of importing. Only namespace, service, from and to narrow it. |
| `namespace` | string | no | Kubernetes namespace to match when the filter has no namespace predicate. |
| `out-directory` | string | no | Directory to write RRPair files to. Defaults to ./proxymock/imported-&lt;provider&gt;-&lt;timestamp&gt;. |
| `prefix` | string | no | Object key prefix to search. Use 'byoc/' for the current OTel awss3 layout. Defaults to the whole bucket. |
| `region` | string | no | S3 provider only: AWS region of the bucket. Defaults to the AWS SDK configuration (AWS_REGION). |
| `s3-endpoint-url` | string | no | S3 provider only: custom endpoint URL for an S3-compatible store (MinIO, DigitalOcean Spaces, GCS S3-interop). Leave empty for AWS S3. |
| `s3-force-path-style` | boolean | no | S3 provider only: use path-style S3 addressing (bucket in the path, not the host). Often required for MinIO and other S3-compatible stores. |
| `service` | string | no | Service name to match when the filter has no service predicate. |
| `status` | string | no | Exact response status to match when the filter has no status predicate, for example 500. |
| `storage-provider` | string | no | s3 (default), gcs with Google ADC, or azureblob with Azure identity or an environment connection string. |
| `to` | string | no | End of the time window when the filter has no timerange, for example now or 2026-06-12T19:00:00Z. Defaults to now. |
| `trace-id` | string | no | Trace ID to match when the filter has no trace predicate. |

### Kubernetes cluster

#### `cluster`

Work the Kubernetes cluster your kubeconfig points at: inspect what is running, turn Speedscale eBPF traffic capture on and off, and run recorded traffic back against a workload inside the cluster. Select the operation with 'action'.

Capture (record real traffic off a running workload):

- 'inject' (mutates): turn capture on for one workload by patching its capture.speedscale.com/* annotations. eBPF capture attaches to running pods, so the workload is NOT restarted, unless it already has a Speedscale sidecar (sidecar.speedscale.com/inject=true) or the Java agent: the operator then removes that, which restarts it. capture-status says whether it has either. Setting 'java_agent' always restarts it, because the agent is injected at pod admission and only loads into new pods. Idempotent.
- 'uninject' (mutates): turn capture off by clearing those annotations. If the workload has an operator-injected sidecar or the Java agent, this removes it, which restarts the workload. Idempotent; already-recorded traffic is untouched.
- 'capture-status' (read-only): report whether capture is on, whether the java agent is enabled, whether the workload has a Speedscale sidecar, which ports are excluded, and whether the workload looks like it runs a JVM.

There are two capture mechanisms and these three actions cover both. By default they record intent in annotations, which the in-cluster operator and nettap daemon act on. On a NAMESPACED install, there is no cluster-wide operator or nettap, so eBPF and Java Agent capture are unavailable. The goproxy SIDECAR is the available capture mechanism: proxymock computes the mutation and applies it with your credentials. You MUST set 'sidecar' to choose it. The mechanism is never inferred from $SPEEDSCALE_NAMESPACE; eBPF inject is refused when the namespaced coordinator is installed, and capture-status explains the unavailable capability. Sidecar capture works on classic installs too. It restarts the workload, records the changed fields in an inventory ConfigMap, and refuses to revert if they drift. Java Agent cannot be combined with sidecar capture. Deployments and StatefulSets only. Call action='status' first if you are unsure which install this is: it reports namespacedMode, and namespacedMode=true means pass sidecar=true.

Replay: run recorded traffic against a workload in the cluster, straight from the kubeconfig. This is the second of proxymock's three independent replay paths: replay_traffic replays on this machine; these actions replay in the cluster your kubeconfig reaches; the cloud_replay tool replays in a cluster registered with Speedscale cloud, needing a cloud login instead of a kubeconfig, the way a dashboard replay does. When the user wants the replay to run through Speedscale cloud, use cloud_replay rather than these actions.

- 'replay-prepare' (read-only, local): analyze recordings on this machine and return the inbound slices a replay can be routed at and the outbound dependencies it can mock. Runs the same analyzer the cloud runs, with no push and no login, so the keys it returns are exactly the keys 'replay-start' accepts. Call this before 'replay-start' rather than guessing dependency keys.
- 'replay-start' (mutates): analyze the recordings on this machine, stage the snapshot in the in-cluster forwarder over a port-forward, and create the replay. No Speedscale cloud login is needed for that; the replay is annotated snapshot-source=local, and its report stays in the cluster (so there is no dashboard link; 'replay-status' shows its result once it finishes). By default ('snapshot_source' auto) the recordings are pushed to Speedscale cloud instead only if staging in the cluster fails, which does need a login. Set 'snapshot_source' to local to forbid that fallback, so the call fails rather than touching the cloud, or to cloud to skip staging and push to the cloud directly. The result says which happened as 'snapshotSource' (local or cloud). Pass 'snapshot_id' to reuse a snapshot already in the cloud and skip both. Give it either 'workload' (replay every inbound slice against a cluster workload; the only shape that can mock dependencies), 'routes' (send individual slices to their own workload, in any namespace, or address; combine with 'workload' for the rest), or 'target' (replay against a plain address, touching nothing in the cluster). 'replay_mode' picks full-replay (default), responder-only or generator-only, and 'build_tag' is recorded on the report, on both install mechanisms. 'mocks' takes the outbound keys from 'replay-prepare'; mocking a dependency makes the responder answer it from the recording instead of letting the workload reach the real thing. Omitting both 'mocks' and 'mock_enabled' mocks every recorded outbound dependency of the workload, which is what makes a replay repeatable - the default of every workload replay path: Speedscale cloud, 'speedctl infra replay', 'proxymock cloud replay', 'proxymock cluster replay start' and the proxymock web Replay tab. List keys in 'mocks' to mock only those, or set 'mock_enabled' to false to mock nothing so the workload reaches its real dependencies. Mocking needs a workload to attach a responder to, so a 'target' replay mocks nothing, and asking one to mock is an error. A parameter that does not apply to the replay shape you picked (for example 'workload_type' with 'target', or 'in_directories' with 'snapshot_id') is refused rather than ignored. Returns immediately with the replay name and report id; it does not block.
- 'replay-status' (read-only): with 'replay_name', the full stage breakdown of one replay including the operator's own explanation of a failure, and for a finished cloud-free replay (snapshotSource local) its result: the verdict, success rate, goals and notifications its generator scored in the cluster, and for LLM traffic how the replayed answers scored against the recorded ones (tool-call match, divergence and failure rates, which goals on llmToolCallMatchPct, llmDivergencePct and llmFailurePct gate on); without it, the replays currently running in the cluster (pass 'all' to include finished ones still present). A replay is garbage-collected after it finishes, so a long-completed replay will not be found; read its report in Speedscale cloud.
- 'replay-logs' (read-only): the generator, responder and system-under-test log lines for a running replay. This is a LIVE tap with no history and is lossy under load, so it returns lines emitted while it is subscribed and nothing from before; it returns nothing for a replay that is not currently running. The complete log is the cloud report.
- 'replay-cancel' (mutates, destructive): stop a running replay by deleting it. This reverts the workload under test and tears down the generator and responder, and produces no report. Refused once the generator has finished, so it cannot discard results that are still being analyzed.

On a NAMESPACED install the replay actions drive a replay REQUEST (a labeled ConfigMap the in-cluster replay coordinator reads) instead of a TrafficReplay, because such an install cannot have the TrafficReplay CRD. A namespaced install is an install mode, not another replay path: the replay still runs from the kubeconfig, through a different in-cluster mechanism. Set 'namespaced' to select that mechanism - it is never inferred (a namespaced install is recognized by what is deployed, not by its namespace name; action='status' reports which mechanisms an install supports). Three things differ with it. There is no push to Speedscale cloud and no login: pass 'snapshot_id' for a complete snapshot already staged in the forwarder, or 'snapshot_file' for an analyzed &lt;snapshot-id&gt;.json with action and reaction files in the adjacent &lt;snapshot-id&gt; directory. It drives exactly one workload, so 'target' is refused. And 'replay-cancel' writes a cancellation the coordinator acts on (it restores the workload as it tears the replay down) instead of deleting anything, and is accepted from every non-terminal state. A replay request also has no TTL, so 'replay-status' still answers for a replay that finished long ago.

Install (read-only):

- 'status': report whether the Speedscale data plane is present, reachable and permitted in the resolved namespace: which components are deployed and ready, whether the forwarder and inspector actually answer over a port-forward (naming the failing hop when they do not), what this kubeconfig is allowed to do there, and which capture and replay mechanism the actions above will therefore drive. It never fails outright: a completely unreachable cluster still produces a full report with each check marked failed, so this is the first action to call when anything else here behaves unexpectedly.

Inspect (read-only, and the fastest way to answer "what is actually in this cluster"):

- 'namespaces': the namespaces the forwarder has observed. Start here when you do not know what is in the cluster. Note that it lists only namespaces nettap has seen traffic in, so it is not the same as 'kubectl get ns'.
- 'nodes': the cluster's nodes with kernel, OS image and container runtime. The kernel version is what to check when eBPF capture records nothing.
- 'services': the Services in a namespace with type, cluster IP and ports. A Service address is usually what 'replay-start' wants as its 'target'.
- 'dependencies': the ConfigMaps, Secrets, Services and volumes one workload references and how it reaches each. This is the DECLARED wiring from the workload's spec, the complement to 'topology' (which shows connections actually observed). Names and reference paths only; no ConfigMap or Secret values are returned.
- 'topology': the service map for one namespace: its workloads, the workloads elsewhere they exchange traffic with, and the observed connections between them. Built from what nettap sees on the wire, so it shows real connections, not declared ones.
- 'workloads': the workloads the forwarder has observed, cluster-wide or in one namespace. These are the names 'inject' and 'replay-start' take.
- 'pods': the pods in a namespace, optionally narrowed to one workload, with node, IP and phase. This is the OBSERVED inventory, not the apiserver's, so a freshly scaled-up workload can show fewer pods than 'kubectl get pods', and fewer than 'logs' returns, since that reads the apiserver through the inspector.
- 'logs': pod logs for a workload. Served by the in-cluster inspector under its own ServiceAccount, so this works even when the kubeconfig cannot read pod logs directly. Set 'previous' to read the last terminated container, the only way to see why a CrashLoopBackOff pod died.
- 'events': Kubernetes events for a workload and its pods. Failed image pulls, scheduling problems, probe failures and OOM kills surface here first.

Everything here needs only a kubeconfig. The inspect and replay actions are served by Speedscale components running in the cluster, which proxymock locates and port-forwards to for you using 'kube_context'; there is nothing to configure and no address to supply. Capture records intent only: the in-cluster operator and nettap daemon watch the annotations and do the actual capture, so annotating a cluster without them installed has no effect.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `action` | string | **yes** | Which cluster operation to run. Read-only: 'capture-status', 'replay-prepare', 'replay-status', 'replay-logs', 'status', 'topology', 'namespaces', 'nodes', 'workloads', 'pods', 'services', 'dependencies', 'logs', 'events'. Mutating: 'inject', 'uninject', 'replay-start', 'replay-cancel'. |
| `all` | boolean | no | action=replay-status listing: include replays that are no longer running but are still in the cluster. |
| `browser` | string | no | A directory of Playwright journeys (spec files) to run instead of replaying the recorded tests. A playwright.config at its root is honored (projects, retries, use); the browser_* settings override it for this run. action=replay-start: the journeys run in the generator pod against 'target', the frontend URL as the cluster reaches it, and ride in the snapshot (staged in the cluster, or pushed with it to Speedscale cloud on snapshot_source=cloud). A responder beside the browser answers the frontend's API calls from the recording; mock_enabled=false sends them to the real APIs instead. 'mocks', 'workload' and 'routes' do not apply. replay_mode defaults to generator-only. |
| `browser_a11y` | boolean | no | With browser: scan every page each journey shows for accessibility violations with axe-core (WCAG 2.0 and 2.1 A and AA by default). Each journey's violations, worst first, are in its results; the browserA11y* goal metrics count them for the run. axe-core comes from @axe-core/playwright next to the journeys, or the browser generator image. |
| `browser_a11y_disable_rules` | array | no | With browser: axe rule ids to leave out, such as color-contrast. Implies the scan. |
| `browser_a11y_fail_on` | string | no | With browser: fail a journey with a violation of at least this impact. Implies the scan. |
| `browser_a11y_tags` | array | no | With browser: axe rule tags to scan for instead, such as wcag2aa or best-practice. Implies the scan. |
| `browser_color_scheme` | string | no | With browser: the color scheme pages see. |
| `browser_devices` | array | no | With browser: run every journey on each Playwright device, such as "iPhone 15" or "Pixel 7" (viewport, user agent, touch and the device's engine). |
| `browser_engines` | array | no | With browser: run every journey in each browser: chromium, firefox, webkit, or a branded channel such as chrome or msedge (installed separately; not available in a cluster). Replaces the journeys' own projects, keeping projects they depend on such as a login setup. |
| `browser_fail_on_flaky` | boolean | no | With browser: count a journey that passed only on a retry as failed. |
| `browser_geolocation` | string | no | With browser: browser location as LATITUDE,LONGITUDE, for example 52.52,13.40. |
| `browser_locale` | string | no | With browser: browser locale, for example de-DE. |
| `browser_no_quarantine` | boolean | no | With browser: let quarantined journeys fail the replay too, to check whether one is fixed. By default the workspace's browser-quarantine.json applies (see browser_journeys action=quarantine): those journeys run and are reported but cannot fail the replay. |
| `browser_permissions` | array | no | With browser: browser permissions to grant up front, for example geolocation. |
| `browser_project` | array | no | With browser: run only these projects of the journeys' own playwright.config, with the projects they depend on. |
| `browser_recover` | boolean | no | With browser: let a step whose locator no longer finds its element carry on with a replacement a model suggests from the page's accessibility tree. A journey that recovers passes only if its calls are all answered from the recording and any product or quantity it then sends is confirmed, by the newest passing run in the workspace's results, a speedscale:protect annotation or what it sent before; it is reported with the old and new locator. replay_traffic asks the model its browser-recover-model parameter names; a cluster or cloud replay asks the tenant's configured model. |
| `browser_retries` | number | no | With browser: retry a failed journey up to this many times; one that passes on a retry is reported flaky. Omit to keep the journeys' config (else 0). |
| `browser_review` | boolean | no | With browser: look for mistakes on every page the journeys show: raw template text, covered text and broken images with plain checks, and typos, wrong amounts and cut-off content with a model. Findings are reported with an id, a confidence and whether they are new; they fail nothing by default. A page listed as not reviewed was not found clean. replay_traffic asks the model its browser-review-model parameter names; a cloud replay asks the tenant's configured model. Accept a finding that is right with browser_journeys action=findings. |
| `browser_review_fail_on` | string | no | With browser: fail a journey with a new page review finding of at least this confidence. Implies the review. |
| `browser_review_max_pages` | number | no | With browser: the most pages sent to the page review's model in one run (default 50). Implies the review. |
| `browser_review_notes` | array | no | With browser: what is intended, for the page review, such as "product pictures are emoji". Implies the review. |
| `browser_review_required` | boolean | no | With browser: fail a journey when the model did not review one of its pages. Implies the review. |
| `browser_shard` | string | no | With browser: run one share of the journeys as INDEX/TOTAL, for example 2/4. |
| `browser_timezone` | string | no | With browser: browser time zone, for example Europe/Berlin. |
| `browser_video` | string | no | With browser: Playwright's video mode. Omit to keep the journeys' config (else off). |
| `browser_viewport` | string | no | With browser: browser viewport as WIDTHxHEIGHT, for example 1280x720. |
| `build_tag` | string | no | action=replay-start: build tag recorded on the report (the TrafficReplay spec field the operator copies into the test config's cluster.buildTag, so it wins over a test config's own value). Same as cloud_replay 'build_tag'. |
| `container` | string | no | action=logs: container to read within each pod. Omit for the pod's first container. |
| `debug` | boolean | no | action=replay-start: run the replay as a debug session. The operator prepares the workload and mocks exactly as for a plain replay, then the generator parks before the first recorded request and sends nothing until the replay_debug tool tells it to (step, run_to, skip, jump, finish, abort). Finishing restores the workload like any replay; a session with no command for 'debug_idle_timeout' finishes itself. Needs the TrafficReplay operator (not namespaced=true). |
| `debug_idle_timeout` | string | no | action=replay-start with debug=true: Go duration after which a session with no command finishes itself (default 30m, max 4h). |
| `debug_pause_on` | array | no | action=replay-start with debug=true: breakpoints every run_to stops at, from assertion-fail, status-mismatch, send-fail, mock-miss, msg:N; 'failure' means the first three. |
| `debug_start_at` | number | no | action=replay-start with debug=true: recorded message number to park at; everything before it is skipped. |
| `force` | boolean | no | Sidecar inject/uninject only: proceed even though a GitOps controller (Argo CD, Flux) manages this workload and will revert the change on its next sync. Only set this when the user has said they accept that. |
| `ignore_inbound_ports` | string | no | Sidecar inject only: comma-separated inbound ports to leave uncaptured. |
| `ignore_outbound_ports` | string | no | Sidecar inject only: comma-separated outbound ports to leave uncaptured. |
| `ignore_ports` | string | no | action=inject only: comma-separated ports to exclude from capture (e.g. '8080,9090'). |
| `in_directories` | array | no | action=replay-prepare and replay-start: directories holding the RRPair files to replay. Defaults to the working directory. Refused with 'snapshot_id' (nothing is staged) and on a namespaced replay (it never reads local recordings). |
| `java_agent` | boolean | no | action=inject only: also inject the Java agent. Restarts the workload, and is only useful when 'capture-status' reports javaDetected. |
| `kube_context` | string | no | Kubeconfig context to target. Omit to use the current-context. |
| `limit` | number | no | action=events: keep only the most recent N events (default 50). action=replay-logs: stop after N lines (default 200). |
| `mock_enabled` | boolean | no | action=replay-start: true or omitted mocks every recorded outbound dependency of the workload (narrow it with 'mocks'); false mocks nothing. The same switch as the proxymock web Replay tab's 'Mock dependencies' checkbox and the cloud_replay tool's 'mock_enabled'. |
| `mocks` | array | no | action=replay-start: outbound dependency keys to mock, taken verbatim from 'replay-prepare'. Only applies to a workload replay, because mocking needs a responder. Omitting both 'mocks' and 'mock_enabled' mocks every recorded outbound dependency of the workload, which is what makes a replay repeatable - the default of every workload replay path: Speedscale cloud, 'speedctl infra replay', 'proxymock cloud replay', 'proxymock cluster replay start' and the proxymock web Replay tab. List keys in 'mocks' to mock only those, or set 'mock_enabled' to false to mock nothing so the workload reaches its real dependencies. Mocking needs a workload to attach a responder to, so a 'target' replay mocks nothing, and asking one to mock is an error. |
| `namespace` | string | no | Kubernetes namespace. Required for every action except 'replay-prepare', 'status', 'namespaces', 'nodes' and the cluster-wide listings ('workloads', 'replay-status'), where omitting it spans the cluster. This always names the WORKLOAD's namespace, never the Speedscale install's; that one comes from $SPEEDSCALE_NAMESPACE. |
| `namespaced` | boolean | no | Replay actions: drive a replay request read by the in-cluster replay coordinator instead of creating a TrafficReplay, for an install without the TrafficReplay CRD. Set this for a namespaced install; it is never inferred from the namespace, exactly like --namespaced on the CLI. The snapshot must be complete in the in-cluster forwarder: use 'snapshot_id' or stage analyzed artifacts with 'snapshot_file'. |
| `pod` | string | no | action=logs: read only this pod instead of every pod of the workload. |
| `previous` | boolean | no | action=logs: read the last terminated container instead of the running one. This is how you find out why a CrashLoopBackOff pod died. |
| `replay_mode` | string | no | action=replay-start, on both install mechanisms: full-replay (default), responder-only or generator-only. The cloud_replay tool has no equivalent: Speedscale cloud's replay request carries no mode. |
| `replay_name` | string | no | action=replay-status and replay-cancel: the replay's name as returned by 'replay-start' or listed by 'replay-status'. Omit on 'replay-status' to list instead. |
| `report_id` | string | no | action=replay-logs: the report id 'replay-start' returned, which scopes the log tap to that replay. |
| `request_name` | string | no | Namespaced replay-start only (refused without namespaced=true): name for the replay request object. Omit to generate one. |
| `routes` | array | no | action=replay-start: send one inbound slice to its own destination, each entry as SLICE=WORKLOAD, SLICE=NAMESPACE/WORKLOAD, SLICE=NAMESPACE/KIND/WORKLOAD or SLICE=scheme://host:port (an address). Slice keys come from 'replay-prepare'; each slice may be routed once. Combine with 'workload', which takes every slice not routed here; mutually exclusive with 'target'. The same vocabulary as cloud_replay 'routes', 'proxymock cluster replay start --route' and the proxymock web Replay tab. Mocks attach to every workload route. |
| `sidecar` | boolean | no | Capture actions: drive the goproxy sidecar, which proxymock computes and applies itself, instead of the eBPF capture annotations. Set this for a namespaced install - nothing there acts on the annotations, so the sidecar is the only mechanism that captures anything; it also works on a classic install. Never inferred from the namespace: without it, capture actions drive the annotations. Deployments and StatefulSets only, and injecting restarts the workload. |
| `snapshot_file` | string | no | Namespaced replay-start only (refused without namespaced=true): path to an analyzed &lt;snapshot-id&gt;.json with action and reaction files in the adjacent &lt;snapshot-id&gt; directory. Stages all artifacts in the forwarder. Use 'snapshot_id' alone when already staged. |
| `snapshot_id` | string | no | action=replay-start: replay a snapshot already in Speedscale cloud instead of staging or pushing the local recordings. |
| `snapshot_name` | string | no | action=replay-start: display name for the snapshot when the recordings are pushed to Speedscale cloud (snapshot_source=cloud, or the auto fallback). A snapshot staged in the cluster has no name, so it is refused with snapshot_source=local and with 'snapshot_id'. Same as cloud_replay 'snapshot_name' and 'proxymock cluster replay start --name'. |
| `snapshot_source` | string | no | action=replay-start: where the replay's snapshot comes from. 'auto' (default) stages the recordings in the in-cluster forwarder and pushes them to Speedscale cloud only if staging fails. 'local' stages them in the forwarder and fails instead of falling back, so the replay never touches Speedscale cloud. 'cloud' skips staging and pushes the recordings to Speedscale cloud, which needs a login. 'local' cannot be combined with 'snapshot_id', which names a snapshot already in the cloud. This only chooses where the snapshot lives; to run the whole replay through Speedscale cloud with no kubeconfig, use the cloud_replay tool. |
| `tail_lines` | number | no | action=logs: read only the last N lines of each pod log. |
| `target` | string | no | action=replay-start: replay against this address instead of a cluster workload. Nothing in the cluster is modified and nothing can be mocked. Mutually exclusive with 'workload'. |
| `test_config` | string | no | action=replay-start: a test config authored in this workspace (proxymock/testconfigs/&lt;name&gt;.json; create and edit one with the test_config tool), or a path to a config JSON file. It is compiled and staged in the in-cluster forwarder alongside the snapshot, so the replay runs it without any Speedscale cloud round-trip. This is how responder replicas and resources get set on a cloud-free replay. Fields the in-cluster path does not honour are reported rather than silently dropped. The name of any built-in Speedscale config (regression, regression_no_mocks, standard, the performance and chaos configs; maintained by Speedscale, read-only) is staged the same way, and omitting this is the built-in regression config. A test config that exists only in Speedscale cloud has to be pulled into the workspace first (proxymock cloud pull test-config &lt;id&gt;). A workspace config cannot be combined with 'snapshot_id', which skips the staging this rides on. With namespaced=true a built-in is named by id and read from Speedscale by the replay itself, and a workspace config travels compiled inside the replay request (the install's replay coordinator has to support it, or the request is refused before anything is written). |
| `tls_out` | boolean | no | Sidecar inject only: unwrap outbound TLS so encrypted upstream calls are captured. Leave unset to keep whatever the workload's own annotations say; passing false turns it off. |
| `wait` | boolean | no | Sidecar inject/uninject only: wait for the rollout to finish, and on inject verify the sidecar came up, before returning. Defaults to true: a sidecar only joins a pod at creation, so returning early would report success for a workload that is not capturing yet. Pass false for a fire-and-forget change. |
| `workload` | string | no | Name of the workload to target. Required for the capture actions, 'logs', 'events' and 'dependencies'; on 'replay-start' it selects the system under test; on 'pods' it narrows the listing. List the options with action='workloads'. |
| `workload_type` | string | no | Workload kind: deployment (default), statefulset, daemonset, replicaset, job or rollout. On replay-start it is also the default kind of every 'routes' workload, and it is refused with 'target', which has no workload. This path takes 'job' and not 'service' because a TrafficReplay references the workload object itself (a Job is one, a Service is not); the cloud_replay tool is the reverse, because the cloud resolves a system under test to a long-running workload or a Service. |

### Process control

#### `list_running`

_Read-only._

List all running proxymock jobs (record, mock, replay).

_No parameters._

#### `read_process_logs`

_Read-only._

Read the stdout or stderr logs from a running proxymock process. Use this to debug failures or understand what a process is doing.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `process` | string | **yes** | Name of the process to read logs from. Must be one of: record, mock, replay. Use list_running tool to see active processes. |
| `log-type` | string | no | Type of log to read: 'stdout' for standard output (default), 'stderr' for error output, or 'both' for combined logs |

## Prompts

Trigger these explicitly. Many clients surface them as slash commands.

#### `record_my_app`

Record inbound and outbound traffic (HTTP, gRPC, databases, and more) from your application using proxymock's recording proxy for later mocking or replay testing.

Try saying: "record traffic", "capture traffic", "record my app", "record API", "start recording", "capture requests", "proxymock record", "record outbound", "record inbound"

#### `replay_traffic`

Replay previously recorded proxymock traffic against a running or local application to detect regressions, using RRPair files as test data.

Try saying: "replay traffic", "replay recorded", "test against app", "proxymock replay", "replay RRPair", "run traffic against", "regression test", "replay my app"

#### `find_breaking_api_changes`

Detect breaking API changes by comparing recorded vs replayed proxymock RRPair traffic, with severity classification and confidence scoring.

Try saying: "find breaking changes", "detect breaking changes", "compare traffic", "compare RRPair", "what broke", "check for regressions", "diff traffic", "API regressions", "breaking API changes"

#### `add_to_cicd`

Integrate proxymock into a CI/CD pipeline (GitHub Actions, GitLab CI, etc.) for automated API regression testing with recorded traffic.

Try saying: "CI/CD", "CICD", "continuous integration", "GitHub Actions proxymock", "GitLab CI proxymock", "CI pipeline proxymock", "automate proxymock", "proxymock in CI", "add to pipeline"

#### `investigate_report`

Investigate a Speedscale replay report to understand why it failed, had low success rate, or showed unexpected behavior including mock mismatches (NO_MATCH), 4xx/5xx responses, assertion failures, or Missed Goals status.

Try saying: "investigate report", "debug report", "analyze report", "report failed", "report shows", "success rate", "why did replay fail", "replay failed", "NO_MATCH", "mocks not matching", "Missed Goals", "understand report", "what went wrong", "compare reports"

#### `investigate_snapshot`

Investigate a Speedscale snapshot - debug missing traffic, analyze captured services, diagnose quality issues, and understand snapshot processing.

Try saying: "investigate snapshot", "debug snapshot", "analyze snapshot", "what's in this snapshot", "why is my snapshot", "snapshot traffic", "debug recording", "check my capture", "snapshot quality"

#### `improve_mock_match_rate`

Tune the mocks behind a replay for any technology: apply match-rate fixes offline, then re-run against the same workload, compare recorded with mocked traffic, and fix each discrepancy by its kind until the measured mock match rate is as high as it can get.

Try saying: "improve match rate", "mock match rate", "tune mocks", "fix mock matching", "increase match rate", "improve mocks", "tune blueprints", "mock drift", "passthrough calls"

## Resources

The server exposes recorded artifacts as read-only resources the assistant can read for context:

- **`rrpair://{path}`**: recorded request/response pair files from the workspace.
- **`report://{path}`**: report artifacts (digest, section JSON, fix prompts) produced by the `generate_report` tool.

## Filter query syntax

The `search_traffic` and `search_local_traffic` tools accept an optional filter query:

```
Optional human-readable filter query string to further filter traffic.
Examples:
- Filter by method: '(method IS "GET")'
- Filter by status: '(status IS "200")'
- Filter by URL: '(url CONTAINS "/api/users")'
- Filter by cluster: '(cluster IS "production")'
- Filter by namespace: '(namespace IS "default")'
- Filter by session: '(session IS "session-id-value")'
- Text search in request/response bodies: '(text CONTAINS "error message")'
- Text search with regex: '(text REGEX "user-[0-9]+")'
- Request body JSON match: '(reqbodyjson IS "{\"body\": {\"field\": \"value\"}, \"ignore_keys\": [\"timestamp\"]}")'
- Request JSON field: '(req_json[field.path] CONTAINS "value")'
- Response JSON field: '(resp_json[field.path] CONTAINS "value")'
- Combine filters: '(method IS "GET") AND (status IS "200")'
```
