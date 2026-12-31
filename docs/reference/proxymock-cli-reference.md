---
title: proxymock CLI reference
description: "proxymock CLI commands, flags, and examples for recording, mocking, replaying, and working with local files, Kubernetes clusters, and Speedscale Cloud."
keywords: [CLI, proxymock, command line, commands, reference]
sidebar_position: 22
---

# proxymock CLI reference

New to proxymock? Start with [installation](../proxymock/getting-started/installation.md), the [CLI quickstart](../proxymock/getting-started/quickstart/quickstart-cli.md), or the [CLI overview](../proxymock/how-it-works/cli.md). To choose between proxymock and speedctl, see [Command-line tools](../getting-started/command-line-tools.md).

For the exact commands and flags shipped with your installed version, run `proxymock --help` or `proxymock <command> --help`.

## Usage

```bash
proxymock [flags]
proxymock [command]
```

## Global flags

- `--app-url string` - URL of the speedscale app
- `--config string` - Config file (default `${HOME}/.speedscale/config.yaml`)
- `-c, --context string` - Uses a specific context from those listed in `${HOME}/.speedscale/config.yaml`
- `--exit-zero` - always exit with status code 0
- `-h, --help` - help for proxymock
- `-v, --verbose count` - verbose output; pass more than once for more verbosity

## Top-level commands

- `admin` - Administrative and maintenance commands (certs, clean)
- `automation` - Run a proxymock web automation headlessly
- `ci` - Run replays in a CI pipeline and report them on the pull request
- `cloud` - Manage your Speedscale Cloud resources
- `cluster` - Inspect and drive a Kubernetes cluster from the command line
- `completion` - Generate the autocompletion script for the specified shell
- `dlp` - Author and validate DLP redaction rules against local RRPair files
- `drift` - Find values that vary across two or more RRPair directories
- `export` - Export recorded traffic to a 3rd party format
- `files` - Utilities for working with RRPair files
- `filter` - Author and validate filter rules against local RRPair files
- `generate` - Generate RRPair files from OpenAPI specification
- `help` - Help about any command
- `import` - Import traffic from a snapshot file or a BYOC S3 bucket
- `init` - Initializes proxymock installation and configuration
- `match-rate` - Tune the outbound mock match rate of a replay, offline
- `mcp` - Model Context Protocol (MCP) server
- `mock` - Run the mock server to respond to outbound requests from your app
- `plan` - Check a test plan's requirements against the recorded traffic
- `protos` - Manage the protobuf schemas that name the fields of recorded protobuf and gRPC bodies
- `recommendations` - Work the replay-tuning recommendations the analyzer finds
- `record` - Record traffic from your app, turning it into RRPair files
- `replay` - Replay tests to make requests to your app
- `report` - Generate a performance/reliability/security report from captured RRPairs
- `send-one` - Send a single test (RRPair) to an arbitrary URL
- `test-config` - Author the generator/responder configuration a replay runs with
- `transform` - Author and validate traffic transforms against local RRPair files
- `validate` - Validate recorded HTTP responses against an OpenAPI spec
- `variations` - Write bad-input copies of recorded requests that the service must refuse
- `version` - Prints current version of client and cloud
- `web` - Start the embedded web interface

## Main workflow commands

### `record`

Record traffic from your app, turning it into RRPair files which can be used to mock responses or run a load test.

**Usage**

```bash
proxymock record [flags]
```

**Examples**

```bash
proxymock record

# write to a specific directory
proxymock record --out my-recording

# launch your application directly
proxymock record -- go run .
proxymock record -- npm start
proxymock record -- python app.py

# set up a reverse proxy for Postgres
proxymock record --map 65432=localhost:5432

# optionally include a protocol for the reverse proxy
proxymock record --map 65432=postgres://localhost:5432
proxymock record --map 1443=https://httpbin.org:443
```

**Flags**

- `--app-health-endpoint string` - Wait for an app health endpoint to return HTTP 200 before starting. Accepts a path like `/healthz` or a full URL.
- `--app-host string` - Host where your app is running (default `localhost`)
- `--app-log-to string` - File path to redirect wrapped application output to
- `--app-port uint32` - Port your app is listening on (default `8080`)
- `--dlp-config string` - DLP rule applied to recorded traffic before it is written: `off`, a JSON file, or the id of a rule in the workspace's `proxymock/dlprules/` directory (default `llm-keys`, see [what is masked](/proxymock/guides/llm-simulation.md#what-is-masked))
- `--health-port int` - Port to expose proxymock's own readiness endpoint
- `--log-to string` - File path to redirect all proxymock output to
- `-m, --map stringToString` - Create a reverse proxy mapping in the form `<LISTEN_PORT>=<BACKEND_HOST>:<BACKEND_PORT>` or `<LISTEN_PORT>=<PROTOCOL>://<BACKEND_HOST>:<BACKEND_PORT>`
- `--out string` - Directory to write recorded test and mock request/response files to (default `proxymock/recorded-<timestamp>`)
- `--out-format string` - Output format for files, one of `markdown` or `json` (default `markdown`)
- `--proxy-in-port uint32` - Port where proxymock listens for inbound traffic that it forwards to `--app-port` (default `4143`)
- `--proxy-out-port int` - Port where proxymock listens for outbound traffic from your app to external services (default `4140`)
- `--svc-name string` - Service name shown in snapshot details when pushed to Speedscale Cloud (default `my-app`)
- `--timeout duration` - Command timeout such as `10s`, `5m`, or `1h` (default `12h`)

### `mock`

Run the mock server to respond to outbound requests from your app with mock responses defined by mock definitions.

**Usage**

```bash
proxymock mock [flags]
```

**Aliases**

```text
mock, run
```

**Examples**

```bash
# start mock server with data from the current working directory
proxymock mock --verbose

# source mock data from one directory and write observed requests and responses to another
proxymock mock --in ./my-recordings --out ./mocked-responses

# launch your application directly
proxymock mock -- go run .
proxymock mock -- npm start
proxymock mock -- python app.py

# set up a reverse proxy for Postgres while mocking
proxymock mock --map 65432=localhost:5432
```

**Flags**

- `--app-health-endpoint string` - Wait for an app health endpoint to return HTTP 200 before starting
- `--app-log-to string` - File path to redirect wrapped application output to
- `--chaos stringArray` - Inject scoped chaos as `'<filter query>:<effect>=<value>[,...]'`, such as latency, status, connection, bandwidth or body effects; see [chaos](/concepts/chaos.md)
- `--dlp-config string` - DLP rule applied to mock results before they are written: `off`, a JSON file, or the id of a rule in the workspace's `proxymock/dlprules/` directory (default `llm-keys`, unless the test config sets a rule)
- `--fault stringArray` - Inject faults as `'<regexp>:action=value[,...]'`; a rate alone injects intermittent 503s
- `--grpc-streaming-immediate` - Send native gRPC stream messages immediately instead of with their recorded timing
- `--pubsub-passes string` - Serve each Google Pub/Sub subscription's recorded messages this many times, or `loop` to serve them without end, each pass after the first with new ack IDs and message IDs (see [Google Pub/Sub](../guides/message-brokers/google-pubsub.md#serve-more-than-the-recorded-volume))
- `--pubsub-gap-multiple string` - Multiply every recorded gap between Google Pub/Sub `StreamingPull` deliveries, in every pass: `0.5` delivers twice as fast and `2` at half speed; `--grpc-streaming-immediate` wins over it (see [Google Pub/Sub](../guides/message-brokers/google-pubsub.md#deliver-faster-or-slower-than-recorded))
- `--health-port int` - Port to expose proxymock's own readiness endpoint
- `--in strings` - Directories to read mock files from recursively (default current directory)
- `--log-to string` - File path to redirect all proxymock output to
- `-m, --map stringToString` - Create a reverse proxy mapping for backends
- `--mock-reload-interval duration` - Reload mock files when they change, checking at this interval such as `1s` (disabled by default)
- `--mock-timing string` - Response timing behavior: `none`, `recorded`, or a multiplier such as `5x` or `.25x` (default `none`)
- `--no-out` - Do not write observed mock requests or responses to disk
- `--no-passthrough` - Return a 404 when no mock matches instead of forwarding the request to the real resource
- `--observe-real-apis` - Send every request to the real resource, even when a mock matches, and name the recorded request it matched
- `--time-tolerant-match` - Answer a request that misses only because its JSON body carries times within 5 minutes of the recorded ones, such as a browser asking for the last 15 minutes a few seconds later
- `--out string` - Directory to write observed `MATCH`, `NO_MATCH`, and `PASSTHROUGH` traffic to (default `proxymock/results/mocked-<timestamp>`)
- `--out-format string` - Output format for files, one of `markdown` or `json` (default `markdown`)
- `--proxy-out-port int` - Port where proxymock listens for outbound connections from your app (default `4140`)
- `--response-selection string` - Choose among responses recorded for the same signature: `round-robin`, or `random` weighted by how often each was recorded (default `round-robin`)
- `--timeout duration` - Command timeout such as `10s`, `5m`, or `1h` (default `12h`)

### `replay`

Replay tests to make requests to your app.

**Usage**

```bash
proxymock replay [flags]
```

**Examples**

```bash
# specify the port to replay against but use the recorded scheme
proxymock replay --test-against localhost:8080

# specify the scheme and port to replay against
proxymock replay --test-against http://localhost:8080

# cycle through tests for 5 minutes
proxymock replay --test-against http://localhost:8080 --for 5m

# run 10 virtual users in parallel
proxymock replay --test-against http://localhost:8080 --vus 10

# direct traffic by service name
proxymock replay \
  --test-against auth=auth.example.com \
  --test-against frontend=http://localhost:8080 \
  --test-against http://localhost:9000

# launch your application directly
proxymock replay --test-against http://localhost:8080 -- go run .
proxymock replay --test-against localhost:8080 -- npm start
proxymock replay --test-against localhost:3000 -- python app.py

# produce recorded Kafka traffic to a broker so your application can consume it
proxymock replay --test-against localhost:9092

# load test a MySQL database with the statements your app sent (user and password from MYSQL_USER / MYSQL_PWD or ~/.my.cnf)
proxymock replay --tests-filter '(direction IS OUT) AND (tech IS MySQL)' \
  --test-against 'mysql://localhost:3306/app?ssl-mode=REQUIRED' --vus 10 --for 1m

# regression test a SQL Server database with the statements your app sent (user and password from MSSQL_USER / MSSQL_PASSWORD)
proxymock replay --tests-filter '(direction IS OUT) AND (tech IS "SQL Server")' \
  --test-against 'sqlserver://localhost:1433?database=app&encrypt=true&trustservercertificate=true'

# regression test an Oracle database (user and password from ORACLE_USER / ORACLE_PASSWORD or generator.oracle in the test config; ?ssl=true for TCPS)
proxymock replay --tests-filter '(direction IS OUT) AND (tech IS Oracle)' \
  --test-against oracle://localhost:1521/FREEPDB1
```

**Flags**

- `--app-log-to string` - File path to redirect wrapped application output to
- `--fail-if strings` - Fail with exit code `1` when a validation condition is true
- `--baseline string` - Prior replay output directory for comparison against known failures
- `--fail-on-new-mismatch` - Exit `3` for a new mismatch; requires `--baseline`
- `--plan string` - A test plan, as a file or a name in `proxymock/plans/`: report whether the replay met each of its requirements. See [Test Plans](../proxymock/guides/test-plans.md)
- `--junit string` - Write a JUnit XML report of the replay to this file, with a test case for every replayed request, journey and gate. See [Report the result on the pull request](../proxymock/guides/cicd.md#report-the-result-on-the-pull-request)
- `--verify-fix` - Interpret recorded errors becoming successful responses as fixes, and check collateral regressions
- `--expect string` - Regular expression selecting recorded-error endpoints; requires `--verify-fix`
- `--ignore-body-changes` - Restrict verdict scoring to response status codes
- `--require-blueprint stringArray` - Require a named blueprint to load and complete at least one transform chain; repeatable
- `--sessions uint` - Use recorded sessions as the unit of load; overrides `--vus`
- `--stage stringArray` - Ordered load stages such as `sessions=5,for=30s` and `sessions=50,for=2m,ramp=1m`; cannot be combined with `--vus`, `--sessions`, `--for`, or `--times`
- `--load-test` - Reduce response collection for high-throughput testing; omits response matching and blueprint activity checks
- `--semantic` - Score response-body similarity using match/divergent/fail bands
- `--semantic-pass float` - Match threshold, default `0.92`
- `--semantic-fail float` - Failure threshold, default `0.70`
- `--semantic-embedder string` - Text scoring backend: `builtin`, `local`, or `openai`
- `--semantic-endpoint string` - Embedding endpoint URL
- `--semantic-model string` - Embedding model
- `--semantic-judge string` - Optional divergent-pair judge: `managed`, `openai`, or `anthropic`
- `--semantic-judge-model string` - Judge model
- `--semantic-judge-endpoint string` - OpenAI-compatible judge endpoint
- `--semantic-judge-cap int` - Maximum judge calls per run, default `25`
- `-f, --for duration` - How long to replay in Go duration format; by default each test runs once
- `--in strings` - Directories to read test files from recursively (default current directory)
- `--log-to string` - File path to redirect all proxymock output to
- `--no-out` - Do not write observed replay requests or responses to disk
- `--out string` - Directory to write observed replay request/response files to (default `proxymock/results/replayed-<timestamp>`)
- `--out-format string` - Output format for files, one of `markdown` or `json` (default `markdown`)
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)
- `--performance` - Deprecated alias for `--load-test`
- `--rewrite-host` - Rewrite the HTTP `Host` header to match the target host and port
- `--llm-model string` - Model name to send in recorded LLM requests in place of the recorded one, to [evaluate another model or checkpoint](/proxymock/guides/llm-eval-gate.md). Applies to OpenAI-compatible (chat completions, text completions and Responses API), Anthropic Messages, Ollama and Amazon Bedrock requests. On a Bedrock request it replaces the model id or inference profile ARN in the URL, and a request signed with SigV4 is changed only together with `--llm-api-key-env`
- `--llm-api-key-env string` - Name of the environment variable holding the API key for the model under evaluation; sent in place of the recorded credential on LLM requests, as a Bearer token or as the `x-api-key` header of an Anthropic Messages request that has one. On a Bedrock request it is an Amazon Bedrock API key, sent as a Bearer token in place of the recorded SigV4 signature
- `--llm-temperature float` - Temperature to set on every recorded LLM request, replacing the recorded value or adding one, to [cut run-to-run noise](/proxymock/guides/llm-eval-gate.md#pin-the-sampling-settings) when comparing models; `0` is the usual choice. Applies to OpenAI-compatible chat, completions and Responses API requests, Anthropic Messages and Ollama requests. Without it each request keeps its recorded sampling settings
- `--llm-seed int` - Whole-number seed to set on every recorded LLM request, replacing the recorded value or adding one. Applies to OpenAI-compatible chat and completions requests and Ollama requests
- `--test-against strings` - Target address to replay against. You can pass this flag multiple times and scope specific targets by service name.
- `--tests-filter string` - Filter that chooses which recorded RRPairs to replay as tests. Everything else is mocked. By default proxymock replays inbound traffic. Use `'(direction IS OUT) AND (tech IS Postgres)'` to send an app's recorded database calls to the database instead. An RRPair tagged `replayRole=test` or `replayRole=mock` keeps that role.
- `--test-config string` - Workspace [test config](/proxymock/guides/test-configs.md) (or path to a config JSON) to use as the base for this replay; flags on this command still override it (default `regression`)
- `--spec string` - OpenAPI 3 contract for local recording coverage goals; defaults to the selected workload's workspace contract
- `--workload string` - Inbound workload for local recording coverage goals when the recording contains several workloads
- `--mocks-out string` - Directory `proxymock mock` wrote while it served this replay's dependencies; evaluates the test config's [`httpOutput`](/reference/configuration/assertions/httpoutput.md) assertion and writes `http-output-diff.json` beside the replay verdict (requires `--test-config`)
- `--timeout duration` - Command timeout such as `10s`, `5m`, or `1h` (default `12h`)
- `-n, --times uint` - Number of times to replay the traffic (default `1`)
- `--upload` - After a browser journey replay, upload the run to Speedscale cloud as a report whose Browser Journeys tab shows it, with the API key proxymock already has. The recording is pushed once as the report's snapshot and reused by later uploads. A replay that passed but could not upload exits `5`. Cannot be combined with `--no-out`. See [Upload a local run to Speedscale](/guides/browser-journeys/upload-local-runs.md)
- `--upload-traces` - With `--upload`, upload Playwright traces and videos too; they hold the page's requests, cookies included, unscrubbed
- `-u, --vus uint` - Number of virtual users to run in parallel (default `1`)

**Validation operators**

- `==`
- `!=`
- `<`
- `<=`
- `>`
- `>=`

**Validation metrics**

- `latency.avg`
- `latency.max`
- `latency.min`
- `latency.p50`
- `latency.p75`
- `latency.p90`
- `latency.p95`
- `latency.p99`
- `requests.failed`
- `requests.per-minute`
- `requests.per-second`
- `requests.response-match-pct`
- `requests.response-pct`
- `requests.result-match-pct`
- `requests.succeeded`
- `requests.total`
- `llm.ttft-p50`, `llm.ttft-p95`, `llm.ttft-max`
- `llm.e2e-p50`, `llm.e2e-p95`, `llm.e2e-max`
- `llm.itl-p50`, `llm.itl-p95`, `llm.itl-max`
- `llm.user-tokens-per-sec-p50`, `llm.user-tokens-per-sec-p95`
- `llm.output-tokens-per-sec`
- `llm.output-tokens`
- `llm.requests`
- `llm.incomplete`
- `llm.token-count-approx-pct`
- `llm.tool-call-match-pct`, `llm.divergence-pct`, `llm.failure-pct`

The `llm.*` speed metrics measure streamed LLM responses; see [LLM Streaming Metrics](/guides/replay/llm-streaming-metrics.md) for their definitions. The last three score replayed LLM answers against the recorded ones; see [Regression Test a Model Swap](/proxymock/guides/llm-eval-gate.md#gate-on-the-three-rates).

`requests.result-match-pct` is the share of requests whose status code matched the recording, the same figure a cloud report shows as its expected status code percentage. A changed response body does not lower it. `requests.response-match-pct` is the share of replayed pairs whose response matched as `replay-verdict.json` scores them, body included, or status only with `--ignore-body-changes`. Gate on it to fail a replay when a body changes. It needs the replayed responses, so it is not reported with `--no-out` or `--load-test`.

Standard replay writes `replay-verdict.json` to the output directory. See [Replay Verdicts](/proxymock/guides/replay-verdicts.md) for exit codes and [Semantic Comparison](/proxymock/guides/semantic-comparison.md) for scoring. Semantic options require `--semantic`. Baseline, fix-verification, and semantic modes require output and cannot use `--no-out` or `--load-test`. `--require-blueprint` cannot use `--load-test`.

## Utility commands

### `generate`

Generate RRPair files from an OpenAPI specification or a `.proto` file. The spec type is detected from the file extension. For a `.proto`, see [Generate tests and mocks from a .proto](/proxymock/grpc/generate-from-a-proto).

**Usage**

```bash
proxymock generate [flags] <openapi-spec-file | service.proto>
```

**Examples**

```bash
# generate mocks from OpenAPI spec, then start a mock server
proxymock generate --out ./mocks api-spec.yaml
proxymock mock --in ./mocks

# generate from OpenAPI spec with default settings
proxymock generate api-spec.yaml

# generate to a specific output directory
proxymock generate --out ./mocks api-spec.json

# generate only endpoints with examples
proxymock generate --examples-only api-spec.yaml

# filter by OpenAPI tags
proxymock generate --tag-filter "users,orders" api-spec.yaml

# override host for generated requests
proxymock generate --host api.staging.com api-spec.yaml

# include optional properties in schemas
proxymock generate --include-optional api-spec.yaml

# generate a gRPC mock and inbound tests from a .proto, one service only
proxymock generate --direction both -I ./proto --include-paths '/orders.v1.Orders/*' ./proto/orders/v1/orders.proto
```

**Flags**

- `--direction string` - `inbound` (tests for replay), `outbound` (mocks for mock, the default), or `both`
- `--examples-only` - Generate only responses with explicit examples; no effect for a `.proto`
- `--exclude-paths string` - Comma-separated path patterns to exclude (`/package.Service/Method` globs for a `.proto`)
- `--host string` - Override the host from the OpenAPI spec (default for a `.proto`: `localhost`)
- `--include-optional` - Include optional properties in generated schemas
- `--include-paths string` - Comma-separated path patterns to include (`/package.Service/Method` globs for a `.proto`)
- `-o, --out string` - Output directory for generated RRPair files
- `--port int` - Override the port for generated requests (default comes from the spec or `80` / `443`)
- `-I, --proto-path stringArray` - Import root for a `.proto` spec, repeatable; the spec's own directory is always searched
- `--tag-filter string` - Generate only endpoints with specific OpenAPI tags; rejected for a `.proto`

### `import`

Import traffic from a Speedscale snapshot file, or from a third-party capture format with the subcommands below. Each subcommand writes RRPair files into your local workspace.

**Usage**

```bash
proxymock import [flags]
proxymock import [command]
```

**Subcommands**

- `import s3` - Import historical traffic from a BYOC S3 bucket (see below)
- `import gcs` - Import historical traffic from a BYOC Google Cloud Storage bucket using Google credentials
- `import har` - Import a HAR document into local RRPair files
- `import postman` - Import a Postman collection into local RRPair files
- `import wiremock` - Import a WireMock project into local RRPair files
- `import goreplay` - Import a GoReplay capture file into local RRPair files
- `import http-wire` - Import raw HTTP wire format files into local RRPair files

**Examples**

```bash
# import from a file, writing RRPair files to the default directory under ./proxymock
proxymock import --file /path/to/snapshot.json

# specify the output directory
proxymock import --file /path/to/snapshot.json --out some/local/path
```

**Flags**

- `--file string` - File to import into the proxymock repository
- `--out string` - Directory where imported RRPair files will be written (default `proxymock/imported-<filename>`)
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

### `import s3`

Import historical BYOC traffic from a customer's own S3 bucket into a local proxymock directory. The BYOC OpenTelemetry `awss3` exporter writes objects under the `byoc/` prefix in hive-style `year=/month=/day=/hour=/minute=` partitions; proxymock reads `_speedscale/byoc-layout.json` when present to enumerate workload-specific prefixes directly, and the legacy Fluent Bit layout is also supported. Use `--local-dir` to read from a local directory tree with the same layout, in which case `--bucket` and AWS credentials are not used. See [Use BYOC traffic with proxymock](/byoc/use-traffic.md) for the full workflow.

**Usage**

```bash
proxymock import s3 [flags]
```

**Examples**

```bash
# import matching traffic from the last hour
proxymock import s3 --bucket my-bucket --prefix byoc/ \
  --filter '(service IS "checkout") AND (status IS "500")'

# import from a local directory with the same layout as the S3 bucket
proxymock import s3 --local-dir ./fixtures/byoc-traffic --prefix byoc/ --service checkout --limit 10

# redact matched traffic on the way in with a local DLP config
proxymock import s3 --bucket my-bucket --prefix byoc/ --from now-15m --dlp-config my-dlp.json
```

**Flags**

- `--bucket string` - S3 bucket containing BYOC traffic
- `--local-dir string` - Local directory with BYOC S3 layout; mutually exclusive with `--bucket`
- `--prefix string` - S3 key prefix to search; use `byoc/` for the current OTel `awss3` layout
- `--filter string` - Speedscale traffic filter string; overlapping criteria override the convenience flags below
- `--from string` - Start time when `--filter` has no timerange, e.g. `now-15m` or `2026-06-12T18:00:00Z` (default `now-1h`)
- `--to string` - End time when `--filter` has no timerange (default `now`)
- `--service strings` - Service filter (repeat or comma-separate) added when `--filter` has no service predicate
- `--endpoint string` - Endpoint/location substring filter added when `--filter` has no endpoint predicate
- `--status string` - Exact status filter added when `--filter` has no status predicate
- `--direction string` - Direction filter (`in` or `out`) added when `--filter` has no direction predicate
- `--namespace string` - Namespace filter added when `--filter` has no namespace predicate
- `--app-label string` - Kubernetes app label used to narrow BYOC layout prefixes
- `--trace-id string` - Trace ID filter added when `--filter` has no trace-related predicate
- `--dlp-config string` - Local DLP config JSON file to apply to matched RRPairs before writing
- `--limit int` - Maximum number of matched RRPairs to write; `0` means unlimited
- `-f, --follow` - Keep importing as new objects arrive; runs until interrupted
- `--poll-interval duration` - How often to re-list the source for new objects when `--follow` is set (default `30s`)
- `--concurrency int` - Maximum number of S3 objects to download and parse concurrently (default `16`)
- `--region string` - AWS region; defaults to the AWS SDK configuration
- `--s3-endpoint-url string` - Custom S3 endpoint URL for S3-compatible stores
- `--s3-force-path-style` - Use path-style S3 addressing
- `--out string` - Directory where imported RRPair files will be written (default `proxymock/imported-s3-<timestamp>`)
- `--out-format string` - Output format for files, one of `markdown` or `json` (default `markdown`)
- `--timeout duration` - Command timeout, e.g. `10s`, `5m`, `1h` (default `12h`)
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

### `import gcs`

Import historical BYOC traffic directly from Google Cloud Storage using the native API and Google Application Default Credentials (ADC). The import shares the S3 command's OTLP-JSON parsing, bucket layout handling, filters, DLP, and follow mode.

**Usage**

```shell
gcloud auth application-default login

proxymock import gcs --bucket my-gcs-bucket --prefix byoc/ \
  --service checkout --from now-1h
```

For other environments, set `GOOGLE_APPLICATION_CREDENTIALS` to a credentials file or use workload identity. The identity needs `storage.objects.list` and `storage.objects.get` on the bucket. AWS HMAC keys are not used.

Use the same filter, follow, and output flags as `import s3`. The default output directory is `proxymock/imported-gcs-<timestamp>/`. The S3-specific flags `--region`, `--s3-endpoint-url`, and `--s3-force-path-style` do not apply.

`--bucket` takes only the bucket name. Set `--prefix` to an object-key prefix such as `byoc/`, not a `gs://` URL or a path containing the bucket name. Omit `--prefix` for the legacy Fluent Bit layout with objects at the bucket root.

See [Google Cloud Storage in the BYOC guide](/byoc/use-traffic.md#google-cloud-storage) for credentials and the optional S3 interoperability compatibility path.

### `send-one`

Send a single test (RRPair) to an arbitrary URL.

**Usage**

```bash
proxymock send-one [path] [URL] [flags]
```

**Examples**

```bash
# send a request to the orders service
proxymock send-one path/to/test.json http://orders:8080/foo/bar
```

**Flags**

- `-h, --help` - help for send-one

## Test config commands

### `test-config`

Inspect and validate the [test configs](/proxymock/guides/test-configs.md) in a workspace. A test config is `proxymock/testconfigs/<id>.json`, holding exactly one complete `TestConfig` as JSON. It is read strictly: an unknown field is an error naming it. `--in` may point at the repo root, the `proxymock` directory, or a recording inside it; all three find the same workspace.

**Usage**

```bash
proxymock test-config [command]
```

**Aliases**

```text
test-config, test-configs, testconfig
```

**Available subcommands**

- `list` - List the test configs available to this workspace, plus the built-in `regression`
- `show <name>` - Show one test config, where it came from, its warnings and any validation problems
- `compile <name>` - Validate a test config and print it exactly as it is sent; fails with the problems listed when it is not valid
- `meta` - Show which run paths (local, cluster, cloud) honour each field, and which fields the operator overrides

**Examples**

```bash
proxymock test-config list -o pretty
proxymock test-config show big-responder
proxymock test-config compile big-responder
proxymock test-config meta
```

**Flags**

- `--in strings` - Workspace directory whose test configs to use (default current directory)
- `-o, --output string` - Output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

Pass a config to a replay with `--test-config` on `proxymock replay`, `proxymock cluster replay start` and `proxymock cloud replay`.

## Replay tuning commands

These commands tune a replay offline, from RRPair files on disk. No replay run, cluster, or Speedscale account is needed. They accept the same `-o/--output` formats as the rest of the CLI. `match-rate` and `recommendations` are separate id spaces: `match-rate` works the Mocks-view outbound match-rate fixes, `recommendations` works the general replay-tuning findings. Both write filter-scoped transforms into the workspace's per-service tuning blueprint rather than rewriting RRPair files, and later replay and mock runs apply the blueprint automatically.

### `match-rate`

Report and improve the rate at which a replay's outbound requests match the recorded mocks. This is the same loop as the web UI's Mocks view and the MCP `mocks` tool, over the same workspace and blueprints. The workspace usually comes from `proxymock cloud pull report <id>`, which materializes both analysis sides as run directories. See [Improve Mock Match Rate with AI](/proxymock/guides/mock-match-rate.md) for the guided workflow.

**Subcommands**

- `match-rate analyze` - Report the match rate and list fix recommendations
- `match-rate accept` - Accept a recommendation into the tuning blueprint
- `match-rate undo` - Remove a previously accepted recommendation
- `match-rate similar` - Deep-dive one projected miss against the recorded mocks

**Examples**

```bash
# report the match rate and list fixes in the current workspace
proxymock match-rate analyze

# analyze a pulled report, naming both sides explicitly
proxymock match-rate analyze --in ./my-app \
  --mock-source snapshot-2026-07-01 --request-source report-2026-07-02

# accept one fix, or everything the analyzer found
proxymock match-rate accept --id 'my-service|body:payment.transaction_id'
proxymock match-rate accept --all

# undo a previously accepted fix
proxymock match-rate undo --id 'my-service|body:payment.transaction_id'

# rank one projected miss against the nearest recorded signatures
proxymock match-rate similar --id proxymock/report-2026-07-02/my-service/abc123.md --max 10
```

**Common flags**

- `--in string` - Workspace directory holding the traffic to analyze (default `.`)
- `--mock-source string` - Run directory supplying the recorded mock signatures (default: newest `snapshot-*`/`recorded-*`/`mocked-*` run)
- `--request-source string` - Run directory supplying the outbound requests to check (default: newest `report-*`/`replayed-*` run)
- `--id string` - Recommendation id (from `match-rate analyze`), shaped `<service>|<target>`; for `similar`, a projected-miss id
- `--all` - (`accept`) Accept every open recommendation with its default transform
- `--transform string` - (`accept`) Override the recommended transform for this id, e.g. `constant`
- `--max int` - (`similar`) How many nearest recorded candidates to return (default `3`)
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

### `recommendations`

Analyze the RRPair files in a workspace and work the general replay-tuning recommendations the analyzer finds. `transform` recommendations are mechanical fixes the traffic needs to replay or mock cleanly (JWT re-signing, timestamp shifting, message-id rotation, data redaction); `traffic` recommendations are informational findings. Accepting merges a recommendation's transform chains into the workspace's per-service tuning blueprint. See [Fix Replay Failures with Recommendations](/proxymock/guides/recommendations.md) for the guided workflow.

**Subcommands**

- `recommendations list` - Analyze and list what the analyzer found, with the id needed to accept or reject each one
- `recommendations accept` - Merge a recommendation's transforms into the blueprint
- `recommendations reject` - Hide a recommendation from future lists

**Examples**

```bash
# list everything the analyzer finds in the current directory
proxymock recommendations list

# only the mechanical transform fixes, from another workspace
proxymock recommendations list --in ./my-app --type transform

# accept or reject one recommendation by id
proxymock recommendations accept --id 3f9a1c2e8b7d4056
proxymock recommendations reject --id 3f9a1c2e8b7d4056
```

**Common flags**

- `--in string` - Workspace directory holding the traffic to analyze (default `.`)
- `--type string` - (`list`) Restrict to one kind: `transform` or `traffic`
- `--reason string` - (`reject`) Why the recommendation is rejected: `not-sensitive` or `no-rule-needed`. `not-sensitive` on a DLP field classifier recommendation also records the field as not sensitive, so the classifier stops proposing it; see [Teach the classifier your data](/guides/dlp/discovering-pii#teach-the-classifier-your-data)
- `--id string` - Recommendation id to accept or reject (from `recommendations list`)
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

## Local rule authoring commands

Author and validate DLP redaction rules, traffic filters, and transforms against local RRPair files. These commands run entirely on your local system: no Speedscale configuration, API key, or network access is required. Each config is the same JSON document Speedscale Cloud uses, so a rule developed locally can be uploaded with `proxymock cloud push <kind>` and a cloud rule can be tested locally after `proxymock cloud pull <kind>`. The `--dlp-config`, `--filter-config`, and `--transform-config` flags each accept a JSON file path or the id of a rule downloaded with the matching `cloud pull`. See [Author DLP and filter rules locally](/proxymock/guides/local-rules.md) for the guided workflow.

### `dlp`

Author and validate DLP (data loss prevention) redaction rules. The redaction pipeline is identical to what `proxymock record --dlp-config` applies at capture time, so `dlp test` reports exactly what a live recording would redact.

**Subcommands**

- `dlp test` - Report what a DLP config would redact from RRPair files, without modifying any file
- `dlp apply` - Write redacted copies of RRPair files

**Examples**

```bash
# report per-field match counts and locations
proxymock dlp test --dlp-config my-dlp.json --in ./recorded

# test a rule saved in the workspace (proxymock/dlprules/standard.json), e.g. by 'proxymock cloud pull dlp standard'
proxymock dlp test --dlp-config standard --in ./recorded

# show the full before/after redaction of one file
proxymock dlp test --dlp-config my-dlp.json --show-redacted ./recorded/api/foo.md

# write redacted copies to a separate directory
proxymock dlp apply --dlp-config my-dlp.json --in ./recorded --out ./redacted
```

**Flags**

- `--dlp-config string` - DLP config JSON file, or the id of a rule in the workspace's `proxymock/dlprules/` directory (resolved from the first `--in`)
- `--in strings` - Directories or RRPair files to read from (default `.`)
- `--show-redacted string` - (`test`) Print the full before/after redaction of this RRPair file instead of the summary
- `--out string` - (`apply`) Directory to write redacted copies to (must be outside `--in`)

### `filter`

Author and validate filter rules. The filter engine is identical to the one the forwarder uses: an RRPair that matches the filter is dropped, one that does not is kept.

**Subcommands**

- `filter test` - Report which RRPairs a filter would keep or drop
- `filter apply` - Write only the RRPairs a filter keeps

**Examples**

```bash
# report which RRPairs would be kept or dropped
proxymock filter test --filter-config my-filter.json --in ./recorded

# list every dropped RRPair, not just a sample
proxymock filter test --filter-config my-filter.json --in ./recorded --show-dropped

# write only the passing RRPairs to a separate directory
proxymock filter apply --filter-config my-filter.json --in ./recorded --out ./filtered
```

**Flags**

- `--filter-config string` - Filter config JSON file, or the id of a rule in the workspace's `proxymock/filters/` directory (resolved from the first `--in`)
- `--in strings` - Directories or RRPair files to read from (default `.`)
- `--show-dropped` - (`test`) List every dropped RRPair instead of a sample
- `--out string` - (`apply`) Directory to write the passing RRPairs to (must be outside `--in`)

### `transform`

Pass a bare transform configuration to `--transform-config`, not the complete blueprint JSON wrapper. A blueprint stores that configuration under `tokenizeConfig`; see [Blueprints](/proxymock/guides/blueprints.md).

Author and validate traffic transforms using the same engine as Cloud snapshot tuning and proxymock web. `transform test` previews changes against the supplied RRPairs. Verify changes that depend on runtime responses or secrets with a replay.

**Subcommands**

- `transform test` - Preview what a transform config would change in RRPair files
- `transform apply` - Write transformed copies of RRPair files

**Examples**

```bash
# preview what a transform set would change
proxymock transform test --transform-config my-transforms.json --in ./recorded

# show the full before/after of one file
proxymock transform test --transform-config my-transforms.json --show ./recorded/api/foo.md
```

**Flags**

- `--transform-config string` - Transform config or blueprint JSON file, or the id of a blueprint in the `--in` workspace (`proxymock/blueprints/<id>.json`)
- `--in strings` - Directories or RRPair files to read from (default `.`)
- `--show string` - (`test`) Print the full before/after transform of this RRPair file instead of the summary
- `--out string` - (`apply`) Directory to write transformed copies to (must be outside `--in`)

### `protos`

Manage the protobuf schemas in the workspace's `proxymock/protos/` directory. With a service's `.proto` files there, recorded protobuf and gRPC bodies show their real field and enum names in proxymock web, these commands and the MCP `protos` tool. See [Read gRPC bodies with your .proto](../proxymock/grpc/name-fields-with-your-proto.md).

**Subcommands**

- `protos list` - List the schemas in `proxymock/protos/` and the services they declare
- `protos add <file|dir|zip|descriptor-set>...` - Copy schemas into `proxymock/protos/`, with every file they import
- `protos map <path-glob>` - Name the request and response types of protobuf calls whose path and Content-Type do not, in `proxymock/protos/mappings.json`
- `protos check <rrpair-file|dir>...` - Show which message type each recorded protobuf body resolves to, or why none did

**Examples**

```bash
# add a proto tree, then see what it declares
proxymock protos add ./proto
proxymock protos list --methods

# add one file whose imports live in a shared tree
proxymock protos add ../shared/proto/acme/orders/v1/orders.proto --proto-path ../shared/proto

# name the response type of protobuf calls over plain HTTP
proxymock protos map '/v1/orders/**' --response acme.orders.v1.Order

# check recorded calls and print each body with its field names
proxymock protos check proxymock/recorded --show named
```

**Flags**

- `-I, --proto-path stringArray` - Directory to resolve imports from that `proxymock/protos/` does not hold, like `protoc -I` (repeatable)
- `--in strings` - (`list`, `add`, `map`) A directory inside the proxymock workspace to use (default `.`)
- `--methods` - (`list`) Also list every gRPC method
- `--force` - (`add`) Replace files in `proxymock/protos/` that have other content
- `--show string` - (`check`) Also print each body: `named` (field names, when a schema matched) or `protoscope`
- `--json` - (`list`, `check`) Write JSON
- `--host string`, `--method string` - (`map`) Only calls to this host glob, or with this HTTP method
- `--request string`, `--response string` - (`map`) Full message names of the request and response bodies
- `--remove` - (`map`) Remove the rule with this host, method and path

## File management commands

### `files`

Utilities for working with RRPair files.

**Usage**

```bash
proxymock files [command]
```

**Available subcommands**

- `compare` - Compare proxymock files
- `convert` - Convert RRPair files between formats
- `update-mocks` - Update mock signatures for RRPair files

### `files compare`

Compare proxymock RRPair files.

**Usage**

```bash
proxymock files compare [flags]
```

**Examples**

```bash
# compare files in the current directory
proxymock files compare

# compare files from two distinct directories
proxymock files compare --in recorded/ --in replayed/

# very verbose output
proxymock files compare -vvv
```

**Flags**

- `--in strings` - Directories or files to read from (default current directory)

### `files convert`

Convert RRPair files between formats.

**Usage**

```bash
proxymock files convert [flags]
```

**Examples**

```bash
# convert all files in the current directory
proxymock files convert

# convert a single JSON file to markdown
proxymock files convert --in file.json

# convert markdown files in the proxymock directory to JSON
proxymock files convert --in proxymock --out-format json
```

**Flags**

- `--in strings` - Directories or files to convert
- `--keep-original` - Keep original files after conversion
- `--out-format string` - Output file format, `markdown` or `json` (default `markdown`)
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

### `files update-mocks`

Update mock signatures for RRPair files.

**Usage**

```bash
proxymock files update-mocks [flags]
```

**Examples**

```bash
# update mocks for files in the current directory
proxymock files update-mocks

# update a single RRPair file
proxymock files update-mocks --in file.md

# update mocks for files in multiple directories
proxymock files update-mocks --in recorded/ --in replayed/

# update mock signatures in a JSONL file
proxymock files update-mocks --in rrs.jsonl
```

**Flags**

- `--in strings` - Directories or files to process
- `--normalize` - Normalize the RRPair after updating the signature
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

## Cloud integration commands

### `cloud`

Manage your Speedscale Cloud resources.

**Usage**

```bash
proxymock cloud [command]
```

**Available subcommands**

- `delete` - Delete artifacts from Speedscale Cloud or a bucket
- `list` - List artifacts in Speedscale Cloud
- `pull` - Pull artifacts from Speedscale Cloud
- `push` - Push artifacts to Speedscale Cloud
- `replay` - Run the recordings in a registered cluster via Speedscale Cloud; takes `--test-config` (see [Choose Where a Replay Runs](/proxymock/guides/replay-paths.md#via-speedscale-cloud))
- `search` - Search remote traffic for a service

### `cloud replay status`

Report where a cloud replay is, with its replay events and goals, and optionally wait for it to finish.

**Usage**

```bash
proxymock cloud replay status <report-id> [flags]
```

**Flags**

- `--wait` - Keep polling until the replay reaches Passed, Missed Goals, Error or Canceled, printing each status change and new event
- `--timeout duration` - How long `--wait` waits before giving up (default `1h`)
- `-o, --output string` - Output format: pretty or json. JSON prints one document on stdout and the live progress on stderr

The exit code is the result: `0` passed, `1` missed goals, `2` usage error, `4` the replay ended in Error or Canceled, `5` the report could not be read (including a config or connection failure at startup), `124` the wait timed out. See [CI/CD exit codes](/proxymock/guides/cicd.md#exit-codes).

### `cloud pull`

Pull artifacts from Speedscale Cloud.

**Usage**

```bash
proxymock cloud pull [command]
```

**Aliases**

```text
pull, download
```

**Available subcommands**

- `cron-job` - Pull a cron job
- `dlp` - Pull a DLP rule set
- `filter` - Pull a filter rule set
- `report` - Pull a report and its artifacts
- `snapshot` - Pull a snapshot and its artifacts
- `test-config` - Pull a test config into the workspace (`proxymock/testconfigs/<id>.json`); warns before overwriting a differing file, `--force` overwrites without asking, `--as` names an editable copy
- `transform` - Pull a transform set
- `user-data` - Pull user-defined documents

### `cloud push`

Push artifacts to Speedscale Cloud.

**Usage**

```bash
proxymock cloud push [command]
```

**Available subcommands**

- `cron-job` - Push a cron job to Speedscale Cloud
- `dlp` - Push a DLP rule to Speedscale Cloud
- `filter` - Push a filter to Speedscale Cloud
- `report` - Push a report and its artifacts
- `run` - Upload a local browser journey replay's run directory as a report; takes `--snapshot-id`, `--name` and `--include-traces` (see [Upload a local run to Speedscale](/guides/browser-journeys/upload-local-runs.md#upload-a-run-you-already-have))
- `snapshot` - Create and push a snapshot from RRPair files
- `spec` - Attach an OpenAPI contract to an existing snapshot
- `test-config` - Push a test config to Speedscale Cloud
- `transform` - Push a transform set to Speedscale Cloud
- `user-data` - Push user-defined documents

`cloud push snapshot --spec <path> --workload <name>` attaches a contract while creating a snapshot. Without `--spec`, contracts in the workspace's `applications/` directory are attached automatically. `cloud push spec <snapshot-id> --workload <name> --spec <path>` attaches a contract to an existing snapshot. Both commands accept the same bucket flags as other snapshot operations.

## Kubernetes cluster commands

These commands work the cluster your kubeconfig points at. Reads and writes go
straight to the cluster, so no Speedscale account or registered inspector is
needed. The one exception is `cluster replay start`, which publishes the
recordings to Speedscale Cloud so the in-cluster generator can pull them.

Use `--kube-context` to pick a context other than your current one. That is the
only connection setting most people ever need: the read and replay verbs are
served by Speedscale components running inside the cluster, and proxymock finds
them and port-forwards to them for you.

`--forwarder-addr` is available on the forwarder-served verbs for the narrow case
where you are already running your own `kubectl port-forward`, or can reach the
forwarder directly. It is never required.

This is the same surface as the `cluster` MCP tool and the Observability view in
`proxymock web`.

### `cluster`

Inspect and drive a Kubernetes cluster from the command line.

**Usage**

```bash
proxymock cluster [command]
```

**Available subcommands**

- `capture` - Turn eBPF traffic capture on or off for a workload
- `dependencies` - Show what a workload depends on
- `events` - Read Kubernetes events for a workload
- `logs` - Read pod logs for a workload
- `namespaces` - List the namespaces the cluster's forwarder can see
- `nodes` - List the cluster's nodes
- `pods` - List the pods in a namespace
- `replay` - Run a recorded snapshot against a workload inside the cluster
- `services` - List the Kubernetes Services in a namespace
- `topology` - Show the service map for a namespace
- `workloads` - List the workloads the cluster's forwarder can see

**Common flags**

- `--kube-context string` - kubeconfig context to target (default: your current-context)
- `-n, --namespace string` - Kubernetes namespace holding the workload
- `--workload string` - workload name to target
- `--workload-type string` - workload kind: deployment, statefulset, daemonset, replicaset, job or rollout

### `cluster capture`

Turn eBPF traffic capture on or off for a Kubernetes workload, and read back
whether it is currently on. These verbs patch `capture.speedscale.com/*`
annotations onto the workload, which records intent: the in-cluster Speedscale
operator and nettap daemon watch those annotations and do the actual capture.

**Usage**

```bash
proxymock cluster capture [command]
```

**Available subcommands**

- `inject` - Turn eBPF traffic capture on for a workload
- `status` - Report whether eBPF capture is on for a workload
- `uninject` - Turn eBPF traffic capture off for a workload

**Flags**

- `--java-agent` - inject only: also inject the Java agent (restarts the workload; only useful for JVM workloads)
- `--ignore-ports int32Slice` - inject only: ports to exclude from capture, comma separated

**Examples**

```bash
# capture a deployment, leaving the health-check port out
proxymock cluster capture inject -n banking-app --workload banking-user --ignore-ports 8080

# check whether capture is on, and whether the workload runs a JVM
proxymock cluster capture status -n banking-app --workload banking-user

# turn it back off
proxymock cluster capture uninject -n banking-app --workload banking-user
```

### `cluster replay`

Run recorded traffic against a workload running in your cluster. The Speedscale
operator provisions the generator that sends the traffic and, when you mock
dependencies, the responder that answers them.

**Usage**

```bash
proxymock cluster replay [command]
```

**Available subcommands**

- `cancel` - Tear down a running replay
- `logs` - Tail a running replay's logs
- `prepare` - Show what a recording can route and what it can mock
- `start` - Push the recordings and start a replay in the cluster
- `status` - Report where a replay is, or list the running ones

**Flags**

- `--in strings` - directories holding the RRPair files to replay (prepare, start)
- `--target string` - start: replay against this address instead of a cluster workload (no mocking)
- `--route strings` - start: send one inbound slice to its own workload as `SLICE=WORKLOAD`; repeatable
- `--mock strings` - start: outbound dependency key to mock, from `replay prepare`; repeatable (default: every recorded dependency)
- `--no-mocks` - start: mock nothing, so the workload reaches its real dependencies
- `--snapshot-id string` - start: replay a snapshot already in Speedscale Cloud instead of pushing these recordings
- `--test-config string` - start: workspace [test config](/proxymock/guides/test-configs.md) (or path to a config JSON) to stage in the cluster and run this replay with (default `regression`)
- `--wait` - start: block until the replay reaches a terminal state, reporting each stage; a replay with no Speedscale cloud then prints its result, including the [LLM answer quality rates](/proxymock/guides/llm-eval-gate.md#a-cluster-replay-with-no-speedscale-cloud) when it sent LLM requests, and exits nonzero if it missed its goals
- `--all` - status: include replays that are no longer running but still in the cluster
- `--source strings` - logs: only stream this component: generator, responder or collector
- `-f, --follow` - logs: keep streaming until interrupted, ignoring `--timeout`
- `--max-lines int` - logs: stop after this many lines

**Examples**

```bash
# find out what can be routed and what can be mocked, locally and without a login
proxymock cluster replay prepare --in proxymock

# replay against a workload, mocking only its database, and block until it finishes
proxymock cluster replay start -n banking-app --workload banking-user \
  --mock 'postgres:banking-postgres:5432' --wait

# split the recording: one slice to its own workload, the rest to --workload
proxymock cluster replay start -n banking-app --workload banking-frontend \
  --route 'checkout:checkout.example.com:8080=banking-gateway'

# what is running right now, then follow one
proxymock cluster replay status
proxymock cluster replay status -n banking-app quiet-otter-1234

# stop one
proxymock cluster replay cancel -n banking-app quiet-otter-1234
```

Every slice goes to exactly one destination. The operator rejects a replay whose
workloads claim overlapping traffic.

`replay logs` is a live tap with no history: it delivers lines emitted while it
is subscribed, so start it while the replay is running. The complete log is the
report in Speedscale Cloud.

### `cluster` read commands

Read-only views of the cluster, each the scriptable equivalent of a panel in the
`proxymock web` Observability view. All support `-o json`.

**Usage**

```bash
proxymock cluster namespaces
proxymock cluster nodes
proxymock cluster workloads [--namespace NS]
proxymock cluster topology --namespace NS
proxymock cluster pods --namespace NS [--workload NAME]
proxymock cluster services --namespace NS
proxymock cluster dependencies --namespace NS --workload NAME
proxymock cluster logs --namespace NS --workload NAME [--container NAME] [--previous] [--tail N] [--since SECONDS]
proxymock cluster events --namespace NS --workload NAME [--limit N]
```

Two different in-cluster services back these, and the difference is visible:

- `topology`, `namespaces`, `nodes`, `workloads` and `pods` come from the
  forwarder's aggregator, which only knows about what nettap has **observed**. A
  workload or pod with no observed traffic is absent, so a freshly scaled-up
  workload can show fewer pods here than `kubectl get pods`.
- `logs`, `events`, `services` and `dependencies` come from the inspector, which
  reads the apiserver under its own ServiceAccount. Those work for any workload,
  observed or not, and work for a user whose own kubeconfig is not allowed to
  read pod logs directly.

**Examples**

```bash
# what is in this cluster
proxymock cluster namespaces
proxymock cluster workloads --namespace banking-app

# what talks to what, from traffic actually seen on the wire
proxymock cluster topology --namespace banking-app

# why is this workload unhealthy
proxymock cluster events -n banking-app --workload banking-user
proxymock cluster logs -n banking-app --workload banking-user --previous

# a pod stuck in init: read the init container the failure names
proxymock cluster logs -n banking-app --workload banking-user \
  --container speedscale-initproxy-responder
```

`--previous` reads the last terminated container, which is the only way to see
why a `CrashLoopBackOff` pod died. When a read comes back empty the output names
the pod's containers, including init containers, so you can pick the right one
with `--container`.

## System commands

### `plan`

Check a test plan's requirements against the recorded traffic. See [Test Plans](../proxymock/guides/test-plans.md).

**Usage**

```bash
proxymock plan [command]
```

**Available subcommands**

- `init <name>` - Write a plan to start from, at `proxymock/plans/<name>.yaml`
- `check` - Say which of a plan's cases the recording and the spec already cover

### `plan check`

Match every case of a test plan against the recorded inbound requests and the OpenAPI spec. Each case is `covered`, `contradicted`, `spec-only` or `uncovered`, with what closes the gap.

**Usage**

```bash
proxymock plan check --plan <plan> [flags]
```

**Flags**

- `--fail-on-gaps` - Exit `1` unless the recording covers every case
- `--in strings` - Recordings to look for the cases in
- `--json` - Write the result as JSON
- `--plan string` - Plan file, or the name of a plan in `proxymock/plans/` (required)
- `--spec string` - OpenAPI spec; defaults to the workload's spec in `proxymock/applications/`
- `--workload string` - Recorded workload, when the recording holds several

### `variations`

Write bad-input copies of recorded requests, each changing one thing the service must refuse, as a new recording. See [Request Variations](../proxymock/guides/request-variations.md).

**Usage**

```bash
proxymock variations [flags]
```

**Examples**

```bash
proxymock variations --in proxymock/recorded
proxymock variations --in proxymock/recorded --spec openapi.yaml --kinds no-auth,other-user
```

**Flags**

- `--in strings` - Recordings to make the variations from
- `--json` - Write the result as JSON
- `--kinds strings` - Kinds of variation to write (default all): `no-auth`, `other-user`, `type`, `missing-field`, `boundary`, `enum`
- `--out string` - Directory to write the variations to (default `proxymock/variations`)
- `--spec string` - OpenAPI spec, for the variations that need one
- `--workload string` - Recorded workload, when the recording holds several

### `journeys`

Write and repair Playwright browser journeys with the frontend's API calls answered from a recording, or discover them against the live backend when there is no recording yet. See [Explore and heal journeys](../guides/browser-journeys/explore-and-heal.md).

**Available subcommands**

- `affected` - List the journeys your code changes can affect
- `create` - Have a model write a Playwright journey from a description
- `discover` - Find an app's journeys without a recording and plan its tests
- `explore` - Write a Playwright journey that makes a recorded user's API calls
- `heal` - Propose a new locator for a journey step whose element moved
- `record` - Record a frontend's backend while its journeys run, as an isolation test

### `journeys affected`

List the journeys the code changes since a branch can affect, with the reason for each, and the ones they cannot. Nothing is run. The journeys directory defaults to the recording's with `--in`, else the workspace's `proxymock/journeys`. See [Run only the journeys a change can affect](/guides/browser-journeys/affected-journeys.md).

**Usage**

```bash
proxymock journeys affected [JOURNEYS_DIR] [flags]
```

**Examples**

```bash
proxymock journeys affected ./e2e
proxymock journeys affected ./e2e --since origin/release
proxymock journeys affected --in proxymock/recorded-app --json
```

**Flags**

- `--browser-devices strings` - Devices the journeys run on, as given to the replay
- `--browser-engines strings` - Browsers the journeys run in, as given to the replay
- `--browser-project strings` - List only these projects of the journeys' `playwright.config`
- `--in strings` - Recording whose journeys to list (repeatable)
- `--json` - Write the result as JSON
- `--passing-run stringArray` - Output directory of an earlier run whose journeys passed, beside the workspace's results (repeatable)
- `--since string` - Branch or commit to count changes from (default the pull or merge request's target branch, else `origin`'s default branch)

`proxymock replay --browser` and `proxymock journeys run` make the same choice with `--browser-affected`, `--browser-changed-since` and `--browser-passing-run`.

### `journeys create`

Have a model use the frontend one action at a time, with the API answered from the recording, until it reaches the goal you describe. The actions that worked become a spec, kept only when it passes a replay against the recording. With `--live`, the model uses the live backend instead, with its calls recorded, and the spec is kept only when it replays against that new recording. Calls that may change data are blocked unless you pass `--allow-writes`. See [Write a journey from a description](../guides/browser-journeys/explore-and-heal.md#write-a-journey-from-a-description) and [Write one against the live backend](../guides/browser-journeys/explore-and-heal.md#write-one-against-the-live-backend).

**Usage**

```bash
proxymock journeys create "<what the journey does>" [flags]
```

**Examples**

```bash
proxymock journeys create "sign in and open order #2" --url http://localhost:5173 --model claude-sonnet-5-5
proxymock journeys create "add a notebook to the cart" --url http://localhost:5173 --model qwen3:14b --model-endpoint http://localhost:11434/v1
proxymock journeys create "open the saturation chart for checkout" --url http://localhost:5173 --model claude-sonnet-5-5 --live
proxymock journeys create "buy the product and check the order total" --url http://localhost:5173 --model claude-sonnet-5-5 --scenarios cart.csv
```

**Flags**

- `--allow-writes` - With `--live`, let the model make calls that may change data
- `--api-host string` - Host the frontend calls, when the recording names another (host or host:port)
- `--block strings` - URL glob patterns of third-party hosts to abort, such as `'**/*.linkedin.com/**'`; repeatable
- `--headed` - Show the browser while the model uses it
- `--in strings` - Recording to answer the frontend's API calls with; not with `--live`
- `--json` - Write the result as JSON
- `--hint string` - Notes for the model, such as which account to sign in with; never a secret
- `--live` - Use the live backend, recording its calls, and check the spec against that recording
- `--max-steps int` - Most actions the model may take (default 20)
- `--model string` - Model that plans the journey, such as `claude-sonnet-5-5` or `qwen3:14b`
- `--model-api-key-env string` - Name of the environment variable holding the API key for `--model` (openai, anthropic, azure-openai)
- `--model-endpoint string` - API root of an openai-compatible model server, such as `http://localhost:11434/v1` for Ollama, or an azure-openai resource
- `--model-provider string` - Provider of `--model`: openai-compatible, openai, anthropic, bedrock or azure-openai (default openai-compatible with `--model-endpoint`, else bedrock)
- `--name string` - Spec file name without .spec.ts (default from the description)
- `--out string` - Journeys directory to write the spec to (default `proxymock/journeys`)
- `--reads strings` - With `--live`, RPC method names that only read although not named like a read, such as `ServiceSaturation`
- `--record-to string` - With `--live`, directory to record the live API calls to (default `proxymock/created-<time>`)
- `--scenarios string` - CSV file with a `Scenario` column; the journey runs once for each row and checks its total ([Check prices with a CSV](/guides/browser-journeys/scenarios.md))
- `--start string` - Page the journey starts on, relative to `--url` (default `/`)
- `--url string` - Frontend to use, such as `http://localhost:5173`

### `journeys discover`

Find the journeys worth testing in a frontend with no recording. discover visits the pages by following their links, with the live API calls recorded through `proxymock record`, and has a model write a test plan to `proxymock/journey-plan.md`. With `--author` the model also writes each planned journey against the live backend, recording its calls on the way. See [Discover journeys without a recording](../guides/browser-journeys/explore-and-heal.md#discover-journeys-without-a-recording).

**Usage**

```bash
proxymock journeys discover [flags]
```

**Examples**

```bash
proxymock journeys discover --url http://localhost:5173 --model claude-sonnet-5-5
proxymock journeys discover --url http://localhost:5173 --model qwen3:14b --model-endpoint http://localhost:11434/v1 --sign-in "sign in as alice@example.com" --author
```

**Flags**

- `--allow-writes` - With `--author`, also write the journeys that change data
- `--author` - Also write each planned journey, using the live backend so its calls are recorded
- `--block strings` - URL glob patterns of third-party hosts to abort in the crawl and the written journeys, such as `'**/*.linkedin.com/**'`; repeatable
- `--headed` - Show the browser
- `--hint string` - Notes for the model, such as which pages to leave alone; never a secret
- `--json` - Write the result as JSON
- `--max-journeys int` - Most journeys the plan proposes (default 5)
- `--max-pages int` - Most pages the crawl visits (default 25)
- `--max-steps int` - Most actions the model may take for one journey (default 20)
- `--model string` - Model that plans the journeys, such as `claude-sonnet-5-5` or `qwen3:14b`
- `--model-api-key-env string` - Name of the environment variable holding the API key for `--model` (openai, anthropic, azure-openai)
- `--model-endpoint string` - API root of an openai-compatible model server, such as `http://localhost:11434/v1` for Ollama, or an azure-openai resource
- `--model-provider string` - Provider of `--model`: openai-compatible, openai, anthropic, bedrock or azure-openai (default openai-compatible with `--model-endpoint`, else bedrock)
- `--out string` - Journeys directory to write specs to with `--author` (default `proxymock/journeys`)
- `--plan string` - File to write the test plan to (default `proxymock/journey-plan.md`)
- `--reads strings` - With `--author`, RPC method names that only read although not named like a read, such as `ServiceSaturation`
- `--record-to string` - Directory to record the live API calls to (default `proxymock/discovered-<time>`)
- `--sign-in string` - Goal the model reaches before the crawl, such as "sign in as alice@example.com"
- `--start string` - Page the crawl starts on, relative to `--url` (default `/`)
- `--storage-state string` - Playwright storage state file to crawl with, such as a signed-in session
- `--url string` - Frontend to discover, such as `http://localhost:5173`

### `journeys explore`

Follow one recorded user's API calls in order, find the link, button or form fill that makes each with the API answered from the recording, and write them as a spec whose steps wait for those calls.

**Usage**

```bash
proxymock journeys explore [flags]
```

**Examples**

```bash
proxymock journeys explore --in proxymock/recorded --url http://localhost:5173
proxymock journeys explore --in proxymock/recorded --list
proxymock journeys explore --in recorded-api --url http://localhost:5173 --api-host localhost:8080 --session 9f2c
```

**Flags**

- `--action-timeout duration` - How long an action gets to make its call (default 2.5s)
- `--api-host string` - Host the frontend calls, when the recording names another (host or host:port)
- `--headed` - Show the browser while exploring
- `--in strings` - Recording to take the user session from and answer the frontend with
- `--json` - Write the result as JSON
- `--list` - List the recording's sessions and exit
- `--max-steps int` - Most steps to explore (default 25)
- `--name string` - Spec file name without .spec.ts (default `explored-<session>`)
- `--out string` - Directory to write the spec to (default `proxymock/journeys`)
- `--session string` - Recorded session to follow, or a prefix of it (default the longest session of a user who got a successful response)
- `--start string` - Page the user starts on, relative to `--url` (default `/`)
- `--url string` - Frontend to explore, such as `http://localhost:5173`

### `journeys history`

Read the journey results the workspace's recent `proxymock replay --browser` runs kept and show, for each journey, its last outcomes, pass rate, flake rate, duration and most recent failure. The journeys that pass least often come first. The flaky journeys not yet quarantined are listed with the command that quarantines them.

**Usage**

```bash
proxymock journeys history [flags]
```

**Examples**

```bash
# the last 20 runs in the workspace's results
proxymock journeys history

# the last 50, as JSON
proxymock journeys history --limit 50 --json
```

**Flags**

- `--dir strings` - Replay output to read, searched recursively (default the workspace's results)
- `--json` - Write the history as JSON
- `--limit int` - Most recent runs to include, at most 50 (default `20`)

### `journeys quarantine`

Keep flaky browser journeys from failing replays. A quarantined journey still runs in every `proxymock replay --browser` and is reported, marked quarantined, but cannot fail the replay, its goals or CI. Quarantines live in the workspace's `browser-quarantine.json`; commit it beside the journeys. `proxymock replay --browser-no-quarantine` lets every journey fail the replay, to check a fix.

**Usage**

```bash
proxymock journeys quarantine list [--all] [--json]
proxymock journeys quarantine add <journey title> --file <spec> [flags]
proxymock journeys quarantine release <id or journey title>
```

**Examples**

```bash
# list the quarantines in effect
proxymock journeys quarantine list

# quarantine a journey in every project, for two weeks
proxymock journeys quarantine add "checkout > pays by card" --file checkout.spec.ts --reason "TICKET-123 payment iframe times out" --ttl 336h

# release it once fixed
proxymock journeys quarantine release "checkout > pays by card"
```

**Flags (add)**

- `--file string` - The journey's spec file, relative to the journeys root (required)
- `--project string` - Quarantine it in this Playwright project only (default every project)
- `--reason string` - Why, such as a ticket or the flake rate seen
- `--ttl duration` - End the quarantine by itself after this long, for example `336h` (default until released)

**Flags (list)**

- `--all` - Include expired quarantines
- `--json` - Write the list as JSON

### `journeys findings`

Accept [page review](/guides/browser-journeys/page-review.md) findings that are right as they are, such as a product name spelled its own way. Later replays still report an accepted finding, but it no longer counts and cannot fail a journey. Other text in the same place is a new finding. Accepted findings live in the workspace's `browser-accepted-findings.json`; commit it beside the journeys.

**Usage**

```bash
proxymock journeys findings list [--json]
proxymock journeys findings accept <finding id> --reason <why> [--in <replay output>]
proxymock journeys findings revoke <finding id>
```

**Examples**

```bash
# accept a finding by the id the replay printed
proxymock journeys findings accept 3f0c9a1b2d4e5f60 --reason "the brand spells it this way"

# list what is accepted
proxymock journeys findings list

# make it count again
proxymock journeys findings revoke 3f0c9a1b2d4e5f60
```

**Flags (accept)**

- `--reason string` - Why it is right as it is (required)
- `--in strings` - Replay output to find it in (default the workspace's results, newest first)

**Flags (list)**

- `--json` - Write the list as JSON

### `journeys heal`

Run the journeys with the API answered from the recording and, for each that fails because an action's locator lost its element, propose a replacement that lets the journey pass with the same API calls as the newest replay where it passed. The heals are written to `journey-heal.diff` beside the journeys folder. With `--pr`, they are also proposed as a GitHub pull request or GitLab merge request into the base branch.

**Usage**

```bash
proxymock journeys heal [flags]
```

**Examples**

```bash
proxymock journeys heal --in proxymock/recorded --browser journeys --url http://localhost:5173
proxymock journeys heal --in proxymock/recorded --browser journeys --url http://localhost:5173 --baseline proxymock/results/replay-passing --write
proxymock journeys heal --in proxymock/recorded --browser journeys --url http://localhost:5173 --pr
```

**Flags**

- `--api-host string` - Host the frontend calls, when the recording names another (host or host:port)
- `--baseline strings` - Replay output to find the newest run where each journey passed (default the workspace's results)
- `--browser string` - Directory of Playwright journeys to heal
- `--candidates int` - Replacement locators to try per step (default 6)
- `--in strings` - Recording to answer the frontend's API calls with
- `--journey string` - Heal only journeys whose title contains this
- `--journey-timeout duration` - Time limit for each journey run (default 30s)
- `--json` - Write the result as JSON
- `--pr` - Propose the accepted heals as a GitHub pull request or GitLab merge request
- `--pr-base string` - Branch the `--pr` fix applies to and merges into (default the CI job's pull request branch, else the current branch)
- `--provider string` - `github` or `gitlab`, for `--pr` against a host whose name does not say
- `--url string` - Frontend the journeys run against, such as `http://localhost:5173`
- `--write` - Apply each accepted heal to its journey file

### `journeys record`

Turn a folder of Playwright journeys into an [isolation test](../guides/browser-journeys/isolation-test.md) of the frontend. The journeys run once against the live frontend and backend through a recorder, with the browser's clock pinned to the time the run starts and its randomness seeded. Only the API calls are kept, in `--out`, and the journeys are copied to `<out>/journeys`. A workspace test config is written with isolation on and goals that every journey passes and no call missed the mocks. Files the frontend serves itself, such as translations, are named in its `frontendPaths`, so the replay loads them from the frontend. Last, the recording is replayed as the isolation test, with nothing but the frontend reachable.

**Usage**

```bash
proxymock journeys record [flags]
```

**Examples**

```bash
proxymock journeys record --browser e2e/journeys --url http://localhost:5173 --out proxymock/recorded-shop
proxymock journeys record --browser e2e/journeys --url http://localhost:3000 --out proxymock/recorded-app --from app-sign-in --test-config app-isolation
```

**Flags**

- `--browser string` - Directory of Playwright journeys to run, honoring a `playwright.config` at its root
- `--browser-answer-model string` - Model that judges the [answers](/guides/browser-journeys/check-ai-answers.md) the journeys attach, with `--browser-answer-provider`, `--browser-answer-endpoint` and `--browser-answer-api-key-env` as for `proxymock replay`
- `--browser-project strings` - Run only these projects of the journeys' `playwright.config` (repeatable)
- `--clock string` - Time to pin the browser's clock to, RFC 3339 or epoch milliseconds (default now)
- `--clock-fixed` - Keep the browser's clock at `--clock` instead of letting it run on from there
- `--force` - Replace an existing recording and test config of the same names
- `--from string` - Test config the journeys sign in with, and the new one is copied from (default the built-in regression config)
- `--no-random-seed` - Leave the browser's randomness alone
- `--no-verify` - Skip replaying the new recording as an isolation test
- `--out string` - New recording to write, such as `proxymock/recorded-app`
- `--random-seed string` - Seed for the browser's randomness (default a new one)
- `--recorder-dir string` - Directory the `--recorder-url` recorder writes to
- `--recorder-url string` - Proxy of a `proxymock record` already running, to record into instead of starting one
- `--test-config string` - Workspace test config to write (default `<out's name>-isolation`)
- `--url string` - The live frontend, such as `http://localhost:5173`

### `journeys screenshots`

List the image comparisons (`toHaveScreenshot`, `toMatchSnapshot`) that failed in a `proxymock replay --browser` run, with the expected, actual and diff images the replay kept under `browser-artifacts/` in its output. Each stays a failure until it is reviewed: `accept` makes the image the journey took the new baseline, and `reject` records that it shows a change to fix. The decisions are kept in `screenshot-review.json` in the replay output.

**Usage**

```bash
proxymock journeys screenshots <replay-dir> [flags]
proxymock journeys screenshots accept <replay-dir> [flags]
proxymock journeys screenshots reject <replay-dir> [flags]
```

**Examples**

```bash
proxymock journeys screenshots proxymock/results/replay-2026-12-01
proxymock journeys screenshots accept proxymock/results/replay-2026-12-01
proxymock journeys screenshots accept proxymock/results/replay-2026-12-01 --baseline home.spec.ts-snapshots/hero-chromium-linux.png --pr
proxymock journeys screenshots reject proxymock/results/replay-2026-12-01 --baseline home.spec.ts-snapshots/hero-chromium-linux.png --reason "the banner lost its padding"
```

**Flags**

- `--json` - Write the review as JSON (list only)
- `--baseline strings` - Accept or reject only this screenshot, by its baseline path relative to the journeys (repeatable)
- `--browser string` - Journeys directory to write the baselines into (accept; default the one the replay ran)
- `--pr` - Propose the new baselines as a GitHub pull request or GitLab merge request instead of writing them (accept)
- `--pr-base string` - Branch the `--pr` baselines merge into (default the CI job's pull request branch, else the current branch)
- `--provider string` - `github` or `gitlab`, for `--pr` against a host whose name does not say
- `--reason string` - What is wrong in the new image, shown in the review (reject)

### `ci`

Run replays in a CI pipeline and report them on the pull request. See [CI/CD](../proxymock/guides/cicd.md).

**Usage**

```bash
proxymock ci [command]
```

**Available subcommands**

- `init` - Write a pipeline that replays recorded traffic on every pull request
- `comment` - Post a replay's result as a pull request comment
- `notify` - Post a replay's result to a webhook, such as a Slack channel
- `tickets` - File Linear or Jira tickets for a replay's regressions

### `ci init`

Write the pipeline file that installs proxymock, replays the recorded traffic against your application, and reports the result on the pull request. `github` writes `.github/workflows/proxymock.yml`. `gitlab` writes `.gitlab/proxymock.gitlab-ci.yml`, and a `.gitlab-ci.yml` that includes it when the project has no pipeline yet.

**Usage**

```bash
proxymock ci init github|gitlab [flags]
```

**Examples**

```bash
# write a GitHub Actions workflow for an app started with 'npm start' on port 3000
proxymock ci init github --app-command "npm start" --app-port 3000

# see the GitLab job without writing it
proxymock ci init gitlab --dry-run

# the isolation test 'proxymock journeys record --out proxymock/recorded-web' made
proxymock ci init gitlab --in proxymock/recorded-web --browser proxymock/recorded-web/journeys \
  --app-command "npm start" --app-port 3000
```

**Flags**

- `--app-command string` - Command that starts your application in the pipeline
- `--app-port int` - Port your application listens on (default `8080`)
- `--browser-affected` - With `--browser`, run only the journeys a pull or merge request's changes can affect
- `--browser string` - Directory of Playwright journeys, relative to the repository root, to run against the application (your frontend) instead of the recorded requests
- `--dry-run` - Print the files instead of writing them
- `--force` - Replace an existing pipeline file
- `--heal` - With `--browser`, open a pull or merge request with `proxymock journeys heal --pr` when a journey fails because its element moved
- `--preview` - Test each pull request's preview deployment instead of starting the application: when a GitHub deployment succeeds, or after GitLab's review app deploy job
- `--screenshots-pr` - With `--browser`, open a pull or merge request with the new images when journeys fail on a screenshot comparison
- `--in string` - Directory of recorded traffic to replay, relative to the repository root (default `proxymock`)
- `--no-mock` - Do not start `proxymock mock`; the application calls its real dependencies
- `--test-config string` - Test config the replay runs with, a built-in or one in `--in`'s workspace (default: with `--browser`, `<recording>-isolation` when `proxymock journeys record` wrote it, otherwise `regression`). An isolation config also sets `mock` to false

### `ci comment`

Post the summary of a finished replay on the pull request or merge request the pipeline is running for. A later run replaces the comment instead of adding another. The argument is the replay's output directory, the one given to `proxymock replay --out`.

**Usage**

```bash
proxymock ci comment <replay-dir> [flags]
```

**Examples**

```bash
proxymock ci comment proxymock/results/ci

# print the comment without posting it
proxymock ci comment proxymock/results/ci --dry-run
```

**Flags**

- `--dry-run` - Print the comment instead of posting it
- `--provider string` - `github` or `gitlab`; detected from the job's environment by default

GitHub Actions needs `GITHUB_TOKEN` and `permissions: pull-requests: write`. GitLab CI needs a project access token with the `api` scope in `PROXYMOCK_GITLAB_TOKEN`.

In a run started by a GitHub `deployment_status` event, the comment goes on the open pull request that has the deployed commit.

### `ci check`

Report the result of a finished replay on the commit the pipeline tested: a GitHub check run, with the replay summary on its page, or a GitLab commit status linking to the job. It passes when the replay passed. A run for a pull request reports on its head commit, and a run started by a `deployment_status` event on the deployed commit.

**Usage**

```bash
proxymock ci check <replay-dir> [flags]
```

**Examples**

```bash
proxymock ci check proxymock/results/ci
proxymock ci check proxymock/results/ci --name "proxymock journeys (preview)"
```

**Flags**

- `--dry-run` - Print the check instead of reporting it
- `--name string` - Name of the check (default `proxymock`)
- `--provider string` - `github` or `gitlab`; detected from the job's environment by default

GitHub Actions needs `GITHUB_TOKEN` and `permissions: checks: write`. GitLab CI needs a project access token with the `api` scope in `PROXYMOCK_GITLAB_TOKEN`.

### `ci notify`

Post the result of a finished replay to a webhook, from `replay-summary.json` in its output directory. The URL comes from `--webhook` or `PROXYMOCK_WEBHOOK_URL`. Set `PROXYMOCK_WEBHOOK_SECRET` to sign a `json` body in the `X-Proxymock-Signature-256` header. See [Post to Slack or a webhook](../proxymock/guides/cicd.md#post-to-slack-or-a-webhook).

**Usage**

```bash
proxymock ci notify <replay-dir> [flags]
```

**Examples**

```bash
PROXYMOCK_WEBHOOK_URL=https://hooks.slack.com/services/... proxymock ci notify proxymock/results/ci

# print the body without posting it
proxymock ci notify proxymock/results/ci --format json --dry-run
```

**Flags**

- `--dry-run` - Print the body instead of posting it
- `--format string` - `slack` or `json`; `slack` for a `hooks.slack.com` URL, `json` otherwise
- `--on string` - `failure` posts only a run with failures; `always` posts every run (default `failure`)
- `--webhook string` - Webhook URL; `PROXYMOCK_WEBHOOK_URL` by default

### `ci tickets`

File a ticket for each new failure of a finished replay in Linear or Jira Cloud, and comment on open tickets when their failure passes or fails again. A failure with an open ticket gets no second one. See [File tickets for regressions](../proxymock/guides/cicd.md#file-tickets-for-regressions).

**Usage**

```bash
proxymock ci tickets <replay-dir> --tracker linear|jira [flags]
```

**Examples**

```bash
proxymock ci tickets proxymock/results/ci --tracker linear --team ENG

# see what it would file and comment, without changing anything
proxymock ci tickets proxymock/results/ci --tracker jira --project SHOP --dry-run
```

**Flags**

- `--bucket strings` - Likely causes to file tickets for: `sut-regression`, `mock-gap`, `volatile-data`, `environment`, `test-config`, `unverified`, `test-repair` (default `sut-regression`)
- `--dry-run` - List what would be filed and commented without changing anything
- `--issue-type string` - Jira issue type (default `Bug`)
- `--max int` - Most new tickets to file in one run (default `5`)
- `--no-prompt` - Leave the fix prompt, which quotes the recorded and replayed requests and responses, out of the ticket
- `--project string` - Jira project key, such as `SHOP`
- `--team string` - Linear team key, such as `ENG`
- `--tracker string` - `linear` or `jira`

Linear needs a personal API key in `LINEAR_API_KEY`. Jira needs `JIRA_BASE_URL`, `JIRA_EMAIL` and `JIRA_API_TOKEN`.

### `admin`

Administrative and maintenance commands. Groups the low-traffic `certs` and `clean` commands under one noun so they stay out of the main `proxymock --help` list.

**Usage**

```bash
proxymock admin [command]
```

**Available subcommands**

- `certs` - Create proxymock TLS certificates
- `clean` - Remove regenerable proxymock directories (replay/mock output and scratch)

> The legacy top-level paths `proxymock certs` and `proxymock clean` still work as hidden aliases for one or two releases, but `proxymock admin certs` / `proxymock admin clean` are the supported paths.

### `admin certs`

Create proxymock TLS certificates.

**Usage**

```bash
proxymock admin certs [flags]
```

**Examples**

```bash
proxymock admin certs
```

**Flags**

- `--force` - Regenerate certificates and overwrite the current ones if they exist
- `--jks` - Create a Java truststore file that includes proxymock certificates

### `admin clean`

Remove regenerable proxymock directories (replay and mock output, and transient replay scratch). Recordings and transform configuration are never touched.

**Usage**

```bash
proxymock admin clean [flags]
```

**Examples**

```bash
# preview what would be removed from ./proxymock
proxymock admin clean --dry-run

# clean a specific workspace without the confirmation prompt
proxymock admin clean --in ./proxymock --yes

# also clear the .proxymock/ web-UI state directory
proxymock admin clean --cache
```

**Flags**

- `--cache` - Also remove the `.proxymock/` web-UI state directory (backups, dismissed hints, replay configs)
- `--dry-run` - Show what would be removed without deleting anything
- `--in string` - Workspace directory to clean (default current directory)
- `-y, --yes` - Skip the confirmation prompt

### `init`

Initialize proxymock installation and configuration.

**Usage**

```bash
proxymock init [flags]
```

**Flags**

- `--api-key string` - Set the API key without being prompted
- `--home string` - Path of the Speedscale home directory (default `${HOME}/.speedscale`)
- `--no-rcfile-update` - Do not automatically update your shell rc file with Speedscale environment variables
- `--overwrite` - Overwrite any existing `config.yaml` file. By default proxymock creates a backup.
- `--quiet` - Suppress all output except fatal errors
- `--rcfile string` - Shell rc file to update with Speedscale environment variables (default `${HOME}/.zshrc`)
- `-y, --yes` - Answer yes to all optional prompts

### `mcp`

Model Context Protocol (MCP) server.

**Usage**

```bash
proxymock mcp [flags]
proxymock mcp [command]
```

**Available subcommands**

- `install` - Install the MCP server configuration for IDEs
- `json` - Print MCP JSON for manual configuration
- `run` - Run the MCP server

### `mcp install`

Install the MCP server configuration for IDEs.

**Usage**

```bash
proxymock mcp install [flags]
```

**Examples**

```bash
# install the stdio MCP server
proxymock mcp install

# install the Streamable HTTP MCP server
proxymock mcp install --http
```

**Flags**

- `--http` - Install the Streamable HTTP transport (`http://localhost:<port>/mcp`) instead of stdio
- `--port int` - Port to use when installing the HTTP transport (default `8080`)
- `--sse` - Deprecated. Install the legacy SSE transport; use `--http` instead

### `mcp json`

Print MCP JSON for manual configuration.

**Usage**

```bash
proxymock mcp json [flags]
```

**Flags**

- `--http` - Generate JSON for the Streamable HTTP transport instead of stdio
- `--port int` - Port to use when generating HTTP configuration (default `8080`)
- `--sse` - Deprecated. Generate JSON for the legacy SSE transport; use `--http` instead

### `mcp run`

Run the MCP server.

**Usage**

```bash
proxymock mcp run [flags]
```

**Examples**

```bash
# run the MCP server over stdio
proxymock mcp run

# run the MCP server over Streamable HTTP (also serves the legacy /sse endpoint)
proxymock mcp run --http --port 7799

# serve a remote dev box; clients send the token in the X-Proxymock-Token header
PROXYMOCK_MCP_TOKEN=<token> proxymock mcp run --http --host 0.0.0.0
```

**Flags**

- `--host string` - Address the HTTP transport listens on (default `127.0.0.1`). Any other address requires an access token
- `--http` - Serve MCP over Streamable HTTP at `http://localhost:<port>/mcp` instead of stdio. The legacy `/sse` endpoint is served on the same port for older clients
- `--port int` - Port to use when serving the HTTP transport (default `7799`)
- `--token string` - Access token clients send in the `X-Proxymock-Token` header. Defaults to `$PROXYMOCK_MCP_TOKEN`. Off loopback, a random token is printed when neither is set
- `--sse` - Deprecated. Serve the legacy SSE transport; use `--http` instead
- `--work-dir string` - Working directory to run the MCP server in

### `completion`

Generate the autocompletion script for the specified shell.

**Usage**

```bash
proxymock completion [command]
```

**Available subcommands**

- `bash` - Generate the autocompletion script for bash
- `fish` - Generate the autocompletion script for fish
- `powershell` - Generate the autocompletion script for powershell
- `zsh` - Generate the autocompletion script for zsh

### `web`

Start the embedded web interface for the workspace and open it in your browser.

**Usage**

```bash
proxymock web [flags]
```

**Examples**

```bash
# open the web interface for the current workspace
proxymock web

# start without a browser and with a fixed access token for scripts
proxymock web --open=false --token "$PROXYMOCK_WEB_TOKEN"
curl -H "Authorization: Bearer $PROXYMOCK_WEB_TOKEN" http://127.0.0.1:7788/api/status
```

**Access token**

Every request to the web server must carry its access token. On start, proxymock prints a URL that ends in `?token=…` and opens it. The browser trades the token for a session cookie, so later links in the same browser work without it. If you open the address without the token, the page asks for the printed URL.

Scripts send the token as `Authorization: Bearer <token>`. The token is random on each start unless you set it with `--token` or `PROXYMOCK_WEB_TOKEN`.

The server also rejects requests from other web origins, and requests addressed to a host name other than `localhost`, an IP address, or the `--host` value. This keeps web pages you visit from reaching your workspace, cluster credentials, or Speedscale API key through the local server.

**Flags**

- `--host string` - Address to bind (default `127.0.0.1`). Any other address makes the server reachable from the network over plain HTTP, and proxymock prints a warning
- `--in strings` - Directory to read RRPair files from (default `.`)
- `-I, --proto-path stringArray` - Directory to resolve imports from that the workspace's `proxymock/protos/` does not hold, like `protoc -I` (repeatable)
- `--open` - Open the browser after start (default `true`)
- `--port int` - Port to bind (default `7788`). If it is taken, the next free port is used. `0` picks a random port
- `--token string` - Access token every request must carry. Defaults to `PROXYMOCK_WEB_TOKEN`, then a random token per start

Run `proxymock web --help` for the chat, cluster, and snapshot bucket flags.

### `version`

Print the current version of client and cloud.

**Usage**

```bash
proxymock version [flags]
```

**Flags**

- `--client` - Show only the local client version
- `-o, --output string` - Console output format, one of `pretty`, `json`, `yaml`, or `csv` (default `json`)

### `validate`

Validate recorded or replayed HTTP responses against an OpenAPI specification, or gRPC responses against a `.proto` file.

```shell
proxymock validate --spec ./openapi.yaml --in ./proxymock/recorded-example
proxymock validate --spec ./proto/orders/v1/orders.proto -I ./proto --in ./proxymock/recorded-example
```

- `--spec string` - OpenAPI 3.0+ JSON or YAML specification, or a `.proto` file; defaults to the selected workload's workspace contract and supports OpenAPI 3.1
- `-I, --proto-path stringArray` - Import root for a `.proto` spec, repeatable
- `--in string` - Required directory containing RRPair files
- `--workload string` - Inbound workload to validate; required when the recording has several

The validator matches methods and route templates and resolves local and component references. It checks response schemas, including types, required fields, enums, and undocumented fields. It runs locally without a Speedscale account.

| Exit | Meaning |
| --- | --- |
| `0` | No contract violations or unmatched routes reported |
| `2` | At least one contract violation |
| `3` | At least one unmatched route, with no contract violations |

Check the number of responses validated as well as the exit code. A run with no applicable HTTP responses does not establish contract coverage. See [OpenAPI validation](/proxymock/guides/openapi.md#validate-recorded-and-replayed-responses) and, for a `.proto`, [Validate and measure coverage](/proxymock/grpc/validate-and-coverage).

### `coverage`

Report which documented OpenAPI operations, response statuses, and JSON response fields appear in a recording. With a `.proto`, operations are gRPC methods, statuses are gRPC status names, and fields are response message fields.

```shell
proxymock coverage --in ./proxymock/recorded-example
proxymock coverage --in ./proxymock/recorded-example --workload orders --json
proxymock coverage --spec ./proto/orders/v1/orders.proto -I ./proto --in ./proxymock/recorded-example --json
proxymock coverage --spec ./gateway.proto --in ./proxymock/recorded-frontend --direction outbound
```

- `--direction string` - Calls to measure: `inbound` (a recorded service's) or `outbound` (a recorded client's, such as a browser's); default `inbound` unless the recording has none
- `--in string` - Required directory containing RRPair files
- `--spec string` - OpenAPI 3.0+ JSON or YAML contract, or a `.proto` file; defaults to `proxymock/applications/<workload>.openapi.yaml`
- `-I, --proto-path stringArray` - Import root for a `.proto` spec, repeatable
- `--workload string` - Inbound workload to measure; required when the recording has several
- `--json` - Print deterministic JSON, including counts and gaps

Coverage measures observed recording traffic. It does not validate that a response conforms to the schema; use `validate` for that check. See [recording coverage](/proxymock/guides/openapi.md#measure-recording-coverage).

The command exits `0` after a successful report, even when cases are missing. Invalid input or a contract that cannot be loaded returns a nonzero error. Use a replay coverage goal to gate CI.
