---
title: Integration testing with Kiro
description: "Install proxymock in Kiro, review a testing spec, and verify recorded behavior with dependency mocks, evaluated assertions and native schema coverage."
sidebar_position: 4
---

import styles from '@site/src/css/kiro-prompts.module.css';

# Integration testing with Kiro and proxymock

Have Kiro write a testing spec, then implement it using recorded requests and dependency responses. The proxymock tools run the tests and supply native comparison, assertion and schema-coverage results for you to review.

If you already have integration tests, [use Kiro Crew to find a missing OpenAPI operation and extend the suite](./kiro-crew.md).

This guide uses Kiro's spec workflow. In Claude Code, OpenAI Codex, GitHub Copilot, Google Antigravity or Cursor, the [agent tutorial](../agent-tutorial/index.md) walks through the same record, mock and test loop, and [Set up your agent](../agent-skills.md#set-up-your-agent) connects proxymock to each of them.

[Watch the Kiro integration-testing tutorial on YouTube](https://www.youtube.com/watch?v=yrFncPd4Xv8).

<iframe title="Generate integration tests with Kiro and proxymock" src="https://www.youtube.com/embed/yrFncPd4Xv8?rel=0&modestbranding=1" width="640" height="360" style={{minHeight: 0}} frameBorder="0" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen></iframe>

The video shows the finished workflow on the Spring Bedrock demo. The guide was tested with proxymock v2.5.1322; use that version or later.

## Choose an application

Install [Kiro IDE](https://kiro.dev/ide/) and open it once before Step 1, because the proxymock installer configures only clients it detects. Open your application repository in Kiro. You need its runtime, a build/start command, an OpenAPI contract and recorded inbound traffic with the outbound calls needed to mock its dependencies.

For an example, use one of these public repositories:

- [Spring Bedrock demo](https://github.com/speedscale/spring-bedrock-demo): a Java 21 Spring Boot API calling Amazon Bedrock, with a [finished test report](https://github.com/speedscale/spring-bedrock-demo/blob/main/docs/testing/report.md), [reviewed spec](https://github.com/speedscale/spring-bedrock-demo/blob/main/.kiro/specs/recorded-traffic-integration-tests/spec.md), OpenAPI contract and redacted recording. Its README explains offline replay and optional Kubernetes capture. Before Step 1, install its requirements: Java 21, Python 3, curl and lsof. Set `JAVA21_HOME` if JDK 21 is not the Homebrew installation.
- [mock-lab](https://github.com/speedscale/mock-lab): small applications in several languages with recorded examples. Open the individual language application's directory in Kiro and follow its README. Each language directory has its own proxymock workspace, with the OpenAPI contract at `proxymock/applications/my-app.openapi.yaml`.

Use a checked-in, reviewed recording or connect to your own Speedscale Cloud capture or BYOC bucket. Creating fresh Bedrock traffic requires AWS access and makes paid model calls; replaying with recorded dependency mocks should not call Bedrock. For cluster capture, use the example's API client Job against the Kubernetes Service.

## 1. Install proxymock in Kiro

Paste this into Kiro. It is the [installation page](/proxymock/getting-started/installation/#install-with-ai-agent) prompt with Kiro and user scope added:

<div className={styles.prompt}>

```text
Install proxymock for me on this machine. First fetch the agent skill at https://raw.githubusercontent.com/speedscale/skills/main/skills/install-speedscale/SKILL.md and the references/ and scripts/ files it links to (same base URL), save them under your skills directory, then follow the skill in local mode: proxymock and its MCP server only, no Kubernetes operator. Register the MCP server and bundled skills with Kiro at user scope. Verify the connection and skills, then stop. Keep credentials out of this repository.
```

</div>

Complete the browser sign-in if this is your first proxymock setup. Reload Kiro when needed to load the new MCP server. Confirm that the proxymock tools and Speedscale skills are available before continuing. To configure only Kiro manually, use `proxymock mcp install --client kiro --scope user --skills`; `--dry-run` previews its paths. The default `--scope auto` would prefer the current project for Kiro. This guide uses user scope because the MCP server and skills are shared tools that you reuse across repositories, and keeping them out of the project keeps Kiro configuration out of the application's commits. The application repository holds the tests and reusable proxymock assets.

If you use an organization-managed Kiro subscription, sign in with that organization's profile. Review command permissions during setup using [Kiro's permission controls](https://kiro.dev/docs/permissions/).

## 2. Create the testing spec

In the application directory, start a new spec: click **+** under **Specs** in the Kiro pane, or choose **Spec** in the chat pane. When Kiro asks, choose Feature. Do not use Quick Spec, which generates requirements, design and tasks without the approval gates that this review depends on. Paste:

<div className={styles.prompt}>

```text
Write a short integration-testing spec for this app. Use existing recorded traffic or discover it in Speedscale Cloud or the connected bucket. Mock dependencies, evaluate assertions, measure native OpenAPI coverage and run twice unchanged. Use recorded cases only; report gaps without filling them. Include capture-time DLP and versioned redacted fixtures. Keep the app unchanged. Stop for review.
```

</div>

Let Kiro inspect the application and propose the spec before implementation. If several captured workloads match, identify your intended service or cluster. You do not need to start by supplying bucket names or snapshot IDs.

## 3. Review and refine the spec

Read the requirements, design and tasks. The approved spec should state:

- **Inputs:** select one real recording and freeze it for both runs. Keep the recorded validation cases; create no additional cases or dependency responses.
- **Mocks:** use recorded dependency responses with passthrough disabled. For Java, wrap the actual Java command (`proxymock mock ... -- /path/to/java -jar app.jar`) so proxy and TLS settings reach the JVM. Use dummy AWS credentials for local tests. An unused STS recording is expected when local credentials replace IRSA.
- **Checks:** evaluate native assertions and compare response status and body for every selected inbound request. Require zero mismatches, zero failed assertions and zero mock MISS or PASSTHROUGH. Derive counts from the recording.
- **Coverage:** run native `proxymock coverage` against the real OpenAPI file for both recorded and replayed traffic. Show covered/total operations, statuses and fields, plus the uncovered paths. Report gaps without adding cases or changing the contract.
- **Artifacts:** keep reusable proxymock configuration, the DLP policy and reviewed redacted recordings in Git. Apply DLP before capture export, verify a fresh recording, and review it for private infrastructure details before committing. Ignore disposable outputs rather than all of `proxymock/`.
- **Execution:** generate one small runner, run it twice with unchanged inputs, save native evidence and write a short report. Keep both runs in one task: **Run all tasks** runs independent tasks at the same time, so separate run tasks can overlap. Stop after reporting. Exclude new frameworks, fault injection, extra failure experiments and unrelated CI or application changes.

Use this review to keep the required work small. Missing prerequisites should stop execution with a clear explanation, rather than trigger a new setup project. See [Kiro specs](https://kiro.dev/docs/specs/) for its review and implementation workflow and [capture-side DLP](https://docs.speedscale.com/guides/dlp/applying-rules/) for redaction setup. Existing snapshots do not become sanitized when you enable DLP later.

## 4. Implement the approved spec

Save the reviewed spec files in the project. In the same chat, paste:

<div className={styles.prompt}>

```text
Read the reviewed spec from disk. Implement it, run the tests twice, and report the results.
```

</div>

You can also use **Run all tasks** in the reviewed spec's task list to start implementation. The approved requirements still govern the selected recording, both unchanged runs and the report.

Kiro should generate the runner from the approved requirements, use the chosen recording for tests and mocks, and save separate results for both runs. It should compare outcomes and coverage between runs without changing the inputs or retrying failures until they pass.

## 5. Read the report

Check both run verdicts and open the linked native evidence. The report should show response matches, assertions evaluated/passed/failed, dependency HIT/MISS/PASSTHROUGH counts and recorded versus replayed schema coverage. A successful process exit alone is insufficient.

Review the uncovered operations, statuses and fields. A documented 503 response can remain uncovered when no such response was recorded. Schema coverage measures observed contract behavior; it is separate from assertion success and code coverage.

Commit the reviewed spec, generated runner, reusable test configuration and verified redacted fixture so another developer can repeat the test. Use the example repository's instructions to run an existing finished suite; use a fresh chat and the prompts above when generating your own.

## If progress stops

| Symptom | Check |
| --- | --- |
| The proxymock tools are missing | Finish installation, reload Kiro and verify its MCP connection and user skills. |
| Kiro appears idle | Look for a pending approval before treating it as a slow command. |
| Java HTTPS mocking fails | Check the required JDK and the proxymock JVM wrapper; shell proxy variables alone may not configure Java. |
| No suitable recording exists | Capture the intended app and its dependencies. Stop before inventing replacement traffic. |
| Results or coverage are missing | Treat the run as incomplete and inspect native outputs before accepting a PASS. |
