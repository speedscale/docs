---
title: Architecture
description: "How proxymock sits in your traffic to record, mock and replay it, for API testing of a service and browser testing of a frontend, and how the same pieces become an isolation test of either one."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Architecture

**proxymock** uses a [proxy](/reference/glossary.md#proxy) in your system's
traffic to do three things:

- **Record** the requests and responses that pass through it, to artifacts in a
  local directory.
- **Mock**: answer requests from those recordings, as a [mock
  server](/reference/glossary.md#mock-server).
- **Replay**: send recorded traffic, or run tests, against your system as its
  client.

What it records, mocks and replays depends on what you are testing:

| | API testing | Browser testing |
|---|---|---|
| System under test | A service, such as a REST or gRPC API | A frontend, running in a real browser |
| The client, replayed as the test | Recorded inbound requests ([tests](/reference/glossary.md#test)) | Playwright [journeys](/guides/browser-journeys/index.md) that click through the frontend |
| The dependencies, answered as [mocks](/reference/glossary.md#mock) | The calls your service makes to APIs, databases and queues | The calls the browser makes to your APIs |
| Record | `proxymock record` | `proxymock record --browser` or `proxymock journeys record` |
| Replay | `proxymock replay` | `proxymock replay --browser` |

An [isolation test](#isolation-testing) combines the two halves for either
kind: proxymock replays the test while the mock server answers every
dependency from the recording and passes nothing through.

## API testing

Get a feel for the shape of your local system with various **proxymock**
configurations:

<Tabs>
  <TabItem value="no-proxymock" label="No proxymock">
This is probably close to what your setup looks like: a client making requests
to your app's API (listening on port `8080` in this case) and your app making
requests to various other services, APIs, databases, etc.

```mermaid
flowchart LR
  Client[client] --> App[your app 8080]
  App --> Deps[dependencies API, database, etc]
```

  </TabItem>
  <TabItem value="proxymock-capturing-outbound" label="Record Mocks">
With **proxymock** we can transparently capture outbound traffic, the requests
your app makes to other services and the associated responses. Once captured
these are called [mocks](/reference/glossary.md#mock) and are written to
artifacts in a local directory.

```mermaid
flowchart LR
  Client[client] --> App[your app 8080] --> PM[proxymock 4140]
  PM --> Deps[dependencies API, database, etc]
  PM --> Local[local directory]
  style Local fill:#FDE68A,stroke:#D97706,stroke-width:1px,color:#111
```

Once the necessary env vars are set in the environment where "your app" is
running, outbound traffic from your app is routed through **proxymock** and
captured in the process. It is **not** necessary to modify your app.

  </TabItem>
  <TabItem value="proxymock-capturing-inbound" label="Record Tests">
With **proxymock** we can capture inbound traffic, the requests your client
makes to your app and the associated responses. Once captured these are called
[tests](/reference/glossary.md#test) and are written to artifacts in a local
directory.

```mermaid
flowchart LR
  Client[client] --> PM[proxymock 4143]
  PM --> Local[local directory]
  PM --> App[your app 8080] --> Deps[dependencies API, database, etc]
  style Local fill:#FDE68A,stroke:#D97706,stroke-width:1px,color:#111
```

Requests from the client are routed through **proxymock** and captured in the
process, but unlike outbound traffic, where we can just set env vars, the
client needs to target the proxy port instead of the app port. In this case
that means making requests to `localhost:4143` instead of `localhost:8080`.

  </TabItem>
  <TabItem value="proxymock-mocking" label="Mock Server">
Once **proxymock** has created [mocks](/reference/glossary.md#mock) from
outbound traffic it can be used as a [mock
server](/reference/glossary.md#mock-server) to respond to requests from your
app. Mock [signatures](/proxymock/how-it-works/signature.md) are generated from
the mock artifacts captured earlier.

<div className="docs-diagram-scroll" style={{'--docs-diagram-width': '850px'}} tabIndex={0} role="region" aria-label="Mocked responses and conditional passthrough">

```mermaid
flowchart LR
  client["Client"] --> app["Application :8080"]
  app --> mock["proxymock :4140"]
  recorded["Recorded mock responses"] -->|"matched response"| mock
  mock -.->|"unmatched request / passthrough"| dependency["Real dependency"]
  classDef recorded fill:#e8f4ee,stroke:#679681,color:#224a3a;
  class recorded recorded;
```

</div>

While dependencies can be fully replaced by **proxymock**, there is a dotted
line to indicate "passthrough", which is what happens when a request to the
mock server does not match a [signature](/proxymock/how-it-works/signature.md).
In that case the request is forwarded to the real resource.

  </TabItem>
  <TabItem value="proxymock-load-generating" label="Replay / Load Generator">
Once **proxymock** has created [tests](/reference/glossary.md#test) from inbound
traffic it can replay those requests back to your app. Requests are
generated from the test artifacts captured earlier.

```mermaid
flowchart LR
  Local[local directory] --> PM[proxymock]
  PM --> App[your app 8080] --> Deps[dependencies API, database, etc]
  style Local fill:#FDE68A,stroke:#D97706,stroke-width:1px,color:#111
```

In this configuration the client is fully replaced by **proxymock**, which makes
requests to your app on port `8080`.

Send enough requests and this replay becomes a full [load
generator](/reference/glossary.md#load-generator). See the **proxymock** flags
to increase the number of [VUs](/reference/glossary.md#vuser), run for a
period of time, skip writing new files from replayed requests, etc.

  </TabItem>
</Tabs>

## Browser testing

In browser testing the client is a real browser, Chromium unless you choose
another, driven by Playwright. The frontend is the system under test, and the
calls the browser makes to your APIs are what proxymock records and mocks. The
frontend's own pages and scripts always load from the frontend, so the build
you test is the one that runs.

<Tabs>
  <TabItem value="browser-no-proxymock" label="No proxymock">
A browser loads your frontend's pages and scripts (served on port `3000` in
this case), and the frontend's code calls your APIs from the browser.

```mermaid
flowchart LR
  Browser[browser] --> Web[your frontend 3000]
  Browser --> APIs[your APIs]
```

  </TabItem>
  <TabItem value="browser-record-journey" label="Record a Journey">
`proxymock record --browser http://localhost:3000` opens Chromium with
Playwright's code generator, with all of the browser's traffic sent through
**proxymock**'s outbound proxy. You click through the journey and close the
window. **proxymock** keeps the API calls the frontend made and writes your
clicks as a Playwright spec, so one recording holds both the test and the mocks
it needs.

```mermaid
flowchart LR
  Browser["Chromium with codegen"] --> PM[proxymock 4140]
  PM --> Web[your frontend 3000]
  PM --> APIs[your APIs]
  PM --> Local["local directory: API calls and journeys/*.spec.ts"]
  style Local fill:#FDE68A,stroke:#D97706,stroke-width:1px,color:#111
```

The browser accepts **proxymock**'s certificate, so HTTPS calls are recorded
too. See [Write journeys](/guides/browser-journeys/write-journeys.md#record-a-journey).

  </TabItem>
  <TabItem value="browser-record-existing" label="Record Existing Journeys">
When you already have Playwright journeys, `proxymock journeys record` runs
them once against the live frontend and APIs, with the browser sent through a
recorder. It pins the browser's clock and seeds its randomness, keeps only the
API calls, copies the journeys into the recording, and writes a test config
that replays them as an [isolation test](#isolation-testing).

```mermaid
flowchart LR
  PM["proxymock: Playwright runs your journeys"] --> Browser[browser]
  Browser --> Web[your frontend 3000]
  Browser --> Rec[proxymock recorder]
  Rec --> APIs[your APIs]
  Rec --> Local["local directory: API calls, journeys, isolation test config"]
  style Local fill:#FDE68A,stroke:#D97706,stroke-width:1px,color:#111
```

See [Test a frontend in isolation](/guides/browser-journeys/isolation-test.md#record-the-test).

  </TabItem>
  <TabItem value="browser-replay-mocks" label="Replay With Mocks">
`proxymock replay --browser` runs the journeys in a browser against the
frontend you name with `--test-against`. With `--browser-proxy`, the browser's
API calls go to `proxymock mock`, which answers them from the recording. The
frontend's pages still load from the frontend itself.

<div className="docs-diagram-scroll" style={{'--docs-diagram-width': '850px'}} tabIndex={0} role="region" aria-label="Browser journeys with API calls answered from a recording">

```mermaid
flowchart LR
  PM["proxymock replay --browser"] --> Browser[browser]
  Browser --> Web[your frontend 3000]
  Browser --> Mock["proxymock mock :4140"]
  recorded["Recorded API calls"] -->|"matched response"| Mock
  Mock -.->|"unmatched call / passthrough"| APIs["Real APIs"]
  classDef recorded fill:#e8f4ee,stroke:#679681,color:#224a3a;
  class recorded recorded;
```

</div>

As in API testing, an unmatched call passes through to the real host unless
the mock server is started with `--no-passthrough`. The report ties each call
to the journey step that made it and names the calls the recording could not
answer. In a Kubernetes cluster the proxy is a responder beside the browser in
the generator pod. See [Mocks and real APIs](/guides/browser-journeys/mocks-and-real-apis.md).

  </TabItem>
  <TabItem value="browser-replay-observe" label="Replay Against Real APIs">
Started with `--observe-real-apis`, `proxymock mock` sends every call to the
real API and compares each response with the recorded call it matches. The
journeys then test the frontend and the APIs together, and the report names
the calls whose real response differs from the recording.

```mermaid
flowchart LR
  PM["proxymock replay --browser"] --> Browser[browser]
  Browser --> Web[your frontend 3000]
  Browser --> Mock["proxymock mock :4140 --observe-real-apis"]
  Mock --> APIs["Real APIs"]
  recorded["Recorded API calls"] -.->|"compared"| Mock
  classDef recorded fill:#e8f4ee,stroke:#679681,color:#224a3a;
  class recorded recorded;
```

See [Compare the real APIs with the recording](/guides/browser-journeys/mocks-and-real-apis.md#compare-the-real-apis-with-the-recording).

  </TabItem>
</Tabs>

## Isolation testing

An isolation test replays the test while every dependency is answered from the
recording, with passthrough off. Nothing behind the system under test needs to
run, and a call the recording cannot answer fails the test instead of quietly
reaching a real system. The same recording then replays the same way on a
laptop, in CI or in a cluster.

<Tabs>
  <TabItem value="isolation-api" label="An API">
**proxymock** replays the recorded tests as the client, and the app runs
behind `proxymock mock --no-passthrough`, which answers its outbound calls from
the same recording.

<div className="docs-diagram-scroll" style={{'--docs-diagram-width': '850px'}} tabIndex={0} role="region" aria-label="API isolation test">

```mermaid
flowchart LR
  Local["recording: tests and mocks"] --> Replay[proxymock replay]
  Replay --> App[your app 8080]
  App --> Mock["proxymock mock --no-passthrough"]
  Local --> Mock
  Mock -.-x Deps["real dependencies, not connected"]
  style Local fill:#FDE68A,stroke:#D97706,stroke-width:1px,color:#111
```

</div>

```bash
proxymock mock --in proxymock/recorded-orders --no-passthrough -- go run .
```

```bash
proxymock replay --in proxymock/recorded-orders --test-against http://localhost:8080
```

See [Bootstrap a regression test](/proxymock/guides/bootstrap-regression-test.md).

  </TabItem>
  <TabItem value="isolation-browser" label="A Frontend">
`proxymock replay` with the test config that `proxymock journeys record`
wrote runs the journeys against the real frontend and starts its own mock
server on the recording, which passes nothing through. The browser's clock
and randomness are pinned to the recording's, so the frontend makes the calls
it made when recorded. A journey fails when any call it makes is not answered
from the recording, even when its own assertions pass.

<div className="docs-diagram-scroll" style={{'--docs-diagram-width': '850px'}} tabIndex={0} role="region" aria-label="Frontend isolation test">

```mermaid
flowchart LR
  Local["recording: API calls and journeys"] --> Replay[proxymock replay]
  Replay --> Browser[browser]
  Browser --> Web[your frontend 3000]
  Browser --> Mock["mock server, no passthrough"]
  Local --> Mock
  Mock -.-x APIs["real APIs, not connected"]
  style Local fill:#FDE68A,stroke:#D97706,stroke-width:1px,color:#111
```

</div>

```bash
proxymock replay --in proxymock/recorded-shop --test-config recorded-shop-isolation
```

A server-rendered frontend, such as one built with Next.js, also calls APIs
from its own server: run that server under `proxymock mock --no-passthrough`
too, so both halves are answered from one recording. See [Test a frontend in
isolation](/guides/browser-journeys/isolation-test.md).

  </TabItem>
</Tabs>
