---
title: Extend a test suite with Kiro Crew
description: Find a missing OpenAPI operation, add a reviewed chat to a copy of your proxymock suite, and replay it twice with recorded Amazon Bedrock replies.
---

# Extend a test suite with Kiro Crew

You just added a feature that summarizes a support chat for the next rep. All ten integration tests pass. Did any of them ask for a summary?

Use Kiro Crew to compare the requests that proxymock replayed with the operations in your OpenAPI contract. Then record one conversation, check the handoff yourself and give Crew a copy of the suite to extend.

## Start with the existing tests

Install [proxymock](/proxymock/getting-started/installation/) and sign in to Kiro Crew Desktop. The [Spring Bedrock demo](https://github.com/speedscale/spring-bedrock-demo/tree/796f321fdb6675e29a3727891dbc6131b57c593a) needs Java 21, Python 3, curl and lsof. Set `JAVA21_HOME` to your JDK 21 directory if you use a different installation from the one in the [test runner](https://github.com/speedscale/spring-bedrock-demo/blob/796f321fdb6675e29a3727891dbc6131b57c593a/scripts/proxymock-it.sh). The baseline and replays run locally without AWS credentials. Recording a new conversation requires Bedrock access and incurs model charges.

Use a fresh checkout to match the contract and recordings in this example.

```bash
git clone https://github.com/speedscale/spring-bedrock-demo.git
cd spring-bedrock-demo
git checkout --detach 796f321fdb6675e29a3727891dbc6131b57c593a
```

Open a new chat in Crew and select `spring-bedrock-demo` as the project. Keep this chat open for the rest of the walkthrough. The project already includes the test runner. If you need to build your first suite, start with [the Kiro IDE guide](./kiro.md).

> Run `./scripts/proxymock-it.sh baseline`. Use the verdict and replayed coverage in `proxymock/results/baseline/summary.json` to tell me which OpenAPI operation we missed. Report counts and route names only. Leave the tests and recordings unchanged.

Check the command before you approve it. Use a fresh run name and matching results directory if you repeat a step.

The ten cases pass all 40 assertions. They exercise two of the three operations. The missing one is `POST /api/chat/summary`. A change could break that endpoint and all ten tests would still pass.

## Record one handoff and read it

Follow the example's [recording commands](https://github.com/speedscale/spring-bedrock-demo/blob/796f321fdb6675e29a3727891dbc6131b57c593a/docs/testing/suite-maintenance.md#run-it-by-hand) starting at “Set `AWS_PROFILE`”. Those commands launch `$JAVA_HOME/bin/java`, so first set `JAVA_HOME` to your JDK 21 directory in that terminal. The test runner sets it only for its own process. Run the recorder locally with the capture policy in the example. Keep credentials and unreviewed traffic out of Crew. In a second terminal in the project, start the chat client.

```bash
./ticket-chat --port 14193
```

Use a fictional case. Say you reset your password and tried a private window, but the new password still gets rejected. Answer the follow-up with the error you saw. Type `/summary`, then `/exit`. Stop the recorder with Ctrl-C.

Read the summary. Would the next rep know the customer already reset the password and still cannot sign in? Check the captured headers and bodies for sensitive data. Confirm that `proxymock/tmp/capture` has two chat requests, one summary request and the three corresponding Bedrock exchanges. Proceed only after you have reviewed the expected responses and redaction.

## Ask Crew to extend a copy

> Run the commands below in order from the project root. Use a copy of the suite. Mock Bedrock with the recorded replies and keep passthrough disabled. Stop if a command fails. Compare both runs with the baseline using only the aggregate test and coverage results. Leave the accepted suite unchanged.

Paste these commands with the prompt.

```bash
python3 scripts/extend-recording.py proxymock/recordings/support-chat proxymock/tmp/capture proxymock/tmp/candidate
PROXYMOCK_IT_RECORDING=proxymock/tmp/candidate PROXYMOCK_IT_MOCK_RECORDING=proxymock/tmp/candidate ./scripts/proxymock-it.sh candidate-a
PROXYMOCK_IT_RECORDING=proxymock/tmp/candidate PROXYMOCK_IT_MOCK_RECORDING=proxymock/tmp/candidate ./scripts/proxymock-it.sh candidate-b
```

The first command copies the original recording and adds the reviewed exchanges. Each run uses the candidate for both incoming requests and outgoing mocks. If you use the old mocks, the new requests can fail because the original recording has no matching Bedrock replies.

## Check the results

Open `summary.json` in each run's directory under `proxymock/results/`. Compare the verdicts, response matches, assertions, mock counts and replayed coverage. Our two-message example used proxymock v2.5.1578.

| Check | Baseline | Each extended run |
| --- | --- | --- |
| Passing cases | 10 of 10 | 13 of 13 |
| Passing assertions | 40 of 40 | 52 of 52 |
| Summary requests | 0 | 1 with a matching response body |
| Bedrock mock hits | 2 | 5 |
| Mock misses | 0 | 0 |
| Passthroughs | 0 | 0 |
| OpenAPI operations | 2 of 3 | 3 of 3 |
| Response statuses | 3 of 8 | 4 of 8 |
| Response fields | 4 of 10 | 5 of 10 |

Check the original file hashes in `proxymock/tmp/candidate/provenance.json` against `proxymock/recordings/support-chat.sha256.json` before accepting the new suite.

The team can now rerun the handoff with the same Bedrock replies. That checks how the application handles a known reply. You still need to evaluate the accuracy of new model responses separately. Four documented statuses and five fields remain untested in this example.
