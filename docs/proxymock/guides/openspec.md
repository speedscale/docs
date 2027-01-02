---
title: Verify OpenSpec Changes
description: Link a proxymock preset to an OpenSpec project so each change is replayed against recorded traffic, with a result per requirement and a count of the differences nobody asked for.
sidebar_position: 10.6
---

# Verify OpenSpec Changes

[OpenSpec](https://github.com/Fission-AI/OpenSpec) says what a change must do. A recording shows what your service did before it. proxymock replays the recording against the changed service, judges it by the change's own requirements, and reports four counts:

| Count | Meaning |
| --- | --- |
| Requirements met | The replayed requests got the status the requirement asks for |
| Requirements unmet | A replayed request of the requirement got another status |
| Differences outside the change | A response no longer matches the recording, and no requirement of the change covers it |
| Requirements not exercised | No replayed request shows the requirement |

A recorded response is the old behavior, so an ordinary regression replay fails on every change you make on purpose. Here, a requirement the change adds, modifies or removes is judged by the status its scenario expects, and everything else is still compared with the recording.

The check runs beside OpenSpec's own verify step, which reads the code. On your machine it needs no Speedscale account.

## Before you start

- OpenSpec 2.4.0 or later, with an `openspec` folder in the project. This guide was tested with 2.5.0.
- [proxymock](../getting-started/installation.md) and its skills in your coding agent. For Claude Code, run `proxymock mcp install --client claude-code --skills`. For another agent, see [Set up your agent](../agent-skills.md#set-up-your-agent).
- A service that starts on your machine, or a [workload in Kubernetes](#replay-in-kubernetes).

## Link the preset

```bash
openspec preset add proxymock-suggest https://github.com/speedscale/skills
```

The preset gives your agent a proxymock step at four points of a change:

| When | Step |
| --- | --- |
| Before the change is applied | Record how the service behaves today, and import the change's requirements into a [test plan](./test-plans.md) |
| After it is applied | Replay the recording against the changed service and report the four counts |
| Before it is archived | Check that the result is current and has nothing open |
| After it is archived | Record the new behavior as the next baseline |

With `proxymock-suggest`, the agent offers each step and waits for your yes. The `proxymock-auto` preset has the same steps and runs them without asking: it starts your service, a local mock server and a local replay. Read a preset before you link it.

Neither preset installs software. When proxymock or the skill is missing, the agent reports the change as "not verified by replay", names the install command, and goes on.

New changes use the preset in place of the project's schema. If your project has a schema of its own, [paste the steps into its config](#use-a-custom-schema) instead.

## Verify a first change

Write the change with OpenSpec as usual. A scenario can be replayed when it names the request in WHEN and the status in THEN:

```markdown
### Requirement: Cancel an order
The service SHALL cancel a stored order and return it.

#### Scenario: The order exists
- **WHEN** a client sends `DELETE /orders/{id}` for a stored order
- **THEN** the status is 200
```

Then apply it. The agent offers the first step before it writes code. To run a step yourself, ask for it by name, such as "prepare the change cancel-returns with proxymock-openspec-verify".

**Prepare** writes `proxymock/plans/<change>.yaml`, with a requirement for each OpenSpec requirement and a case for each scenario. A scenario that does not state its request and status comes back `unmapped`. The agent reads the scenario and fills in the request, then shows you the plan. Check it, because a wrong request is a false "met". A scenario with nothing to see on the network, such as a log line, stays unmapped and fails nothing.

Send the requests of new endpoints while you record, even though the old code answers `404`. Send the input behind each outcome too: a scenario about a missing order needs a request for an order that does not exist.

**After apply**, the agent replays and reports:

```text
Requirements met: 1
Requirements unmet: 0
Differences outside the change: 1
Requirements not exercised: 0
```

Each unmet requirement and each difference has a [failure bundle](./replay-verdicts.md#failure-bundles) with both responses and the likely cause. If you meant a difference, add it to the change's spec and import again. There is no list of accepted differences.

**After archive**, the agent records the new behavior and settles the plan. From then on its cases are compared with the new recording, and the plan stays as a regression plan. Commit the recording and the plan together.

### Run it by hand

The same commands work without an agent:

```bash
proxymock plan import cancel-returns
proxymock plan check --plan cancel-returns --in proxymock/recorded
proxymock replay --in proxymock/recorded --test-against localhost:3000 --plan cancel-returns \
  --fail-if 'requests.outside-change > 0' --fail-if 'requirements.unmet > 0'
```

The replay exits with code 1 when a condition is true. Each of these conditions reads one of the four counts, and needs the plan of an open change:

| Condition | Fails on |
| --- | --- |
| `requests.outside-change > 0` | A difference no requirement of the change covers |
| `requirements.unmet > 0` | A requirement the service does not meet, such as one nobody built yet |
| `requirements.not-exercised > 0` | A requirement no replayed request shows, including one with an `unmapped` case |

Use the first two after the change is applied. Before that its requirements are unmet, so leave `requirements.unmet` out when you replay the old code. Add the third when the recording has to cover every requirement. A scenario with nothing to see on the network then fails the replay too.

`proxymock plan import` runs `openspec show <change> --json`. Without OpenSpec on the machine, pipe that output into `proxymock plan import -`. Import again after you edit the change: your mapped requests are kept, and the output names each requirement that changed. `plan check` and `replay` warn when the plan is behind the change.

After you archive the change, record the new behavior before you settle the plan. A settled plan is compared with the recording. With the old recording its requirements read as not exercised, and a regression check fails on every status you changed on purpose. Start the changed service under the recorder, with its real dependencies:

```bash
proxymock record --out proxymock/recorded-new --app-port 3000 -- npm start
```

In another terminal, send it the requests of the old recording, then stop the recorder:

```bash
proxymock replay --in proxymock/recorded --test-against localhost:4143 --no-out
```

Stopping the recorder also stops the service it started. Settle the plan, then start the service again and check the plan against the new recording. Every requirement you exercised should pass:

```bash
proxymock plan settle --plan cancel-returns
proxymock replay --in proxymock/recorded-new --test-against localhost:3000 --plan cancel-returns -- npm start
```

Commit the new recording with the settled plan, and use it in place of the old one from then on.

## Write specs for a service you already have

Ask your agent for the `proxymock-openspec-baseline` skill, with a recording:

```text
Write the first OpenSpec specs for this service from proxymock/recorded, with the proxymock-openspec-baseline skill.
```

It groups the recorded endpoints into capabilities and writes an OpenSpec change with a requirement for each endpoint and a scenario for each status the service answered, errors included. It names fields and never copies recorded values. Then it imports the change and checks that the recording covers every scenario.

The specs describe what the service does today, which is not always what it should do. Review the change and archive it yourself. Where the traffic contradicts a spec you have, the skill reports it and writes nothing.

## Gate a pull request

Commit the plan and the recording with the change. CI needs no OpenSpec: it reads the plan.

Start from [the CI script](./cicd.md#2-the-script), set `PROXYMOCK_IN_DIR` to your recording, and replace its `run_replay` function:

```bash
run_replay() {
  # an open change's plan has a change line, and a settled one does not
  open_plan=$(grep -l '^change:' proxymock/plans/*.yaml 2>/dev/null | head -n 1 || true)
  if [ -n "$open_plan" ]; then
    set -- --plan "$open_plan" --fail-if "requests.outside-change > 0" --fail-if "requirements.unmet > 0"
  else
    set -- --test-config regression
  fi

  proxymock replay \
    --in "$PROXYMOCK_IN_DIR" \
    --test-against localhost:$APP_PORT \
    --out proxymock/results/ci \
    "$@" \
    -- $APP_COMMAND
}
```

A pull request with an open change fails on a difference outside the change and on an unmet requirement. Any other pull request gets the usual regression check. The script judges one open change per pull request.

- `requirements.unmet` is what fails a change nobody built. The old code replays as recorded, so nothing is outside the change.
- A requirement that was not exercised does not fail the pull request. Read the count in `proxymock/results/ci/replay-summary.md`, or add `--fail-if "requirements.not-exercised > 0"`.
- Each condition stops with an error when the plan is settled or has no change, so it never passes by checking nothing.
- Do not pair an open plan with the built-in `regression` test config. Its goal compares every status with the recording, so it fails on the changes you asked for.

## Replay in Kubernetes

When the service runs in a cluster, the skill can replay there through Speedscale cloud. Everything about OpenSpec stays in your repository, and the cloud judges the plan it is handed.

| Where the replay runs | Needs a Speedscale login | Requirements judged |
| --- | --- | --- |
| Your machine or a CI runner | No, apart from the [license for unattended runs](./initialize.md#ci-and-other-non-interactive-modes) | Yes, by proxymock |
| A cluster registered with Speedscale cloud | Yes | Yes, by the cloud, with the same rule |
| A cluster through your kubeconfig, without Speedscale cloud | No | No. You get the regression result only |

The plan travels in the test config. Attach it, then start the [cloud replay](./cicd.md#gate-on-a-cloud-replay) with `--test-config orders`, which uploads the config:

```bash
proxymock test-config new orders --from regression
proxymock test-config attach-plan orders cancel-returns
```

Attach it again after every import and after you settle it, because the test config holds a copy. The skill does this before each replay. If you start a cloud replay another way, run `proxymock plan check` first: the cloud cannot see your OpenSpec change, so it judges an outdated plan as it is.

In the dashboard, the report's **Requirements** tab and the **Overview** show the four counts. Differences outside the change link to their requests on the **Accuracy** tab. The test config's goals still compare with the recording, so a report can say Missed Goals for a change that does what it was asked to. Read the Requirements tab for the verdict on the change.

If the tab says an older analyzer judged the report, press **Reanalyze**.

## Use a custom schema

A preset replaces the project's schema. To keep yours, add the steps to `openspec/config.yaml`. If the file has a `lifecycle` section already, merge the actions and triggers into it.

```yaml
lifecycle:
  actions:
    proxymock-prepare:
      title: Prepare replay verification
      description: Record how the service behaves today and import the change's requirements into a test plan.
      instructions: |
        This runs before the first line of the change is written. Use the
        proxymock-openspec-verify skill, step "Prepare", for this change.
        If that skill or the proxymock command is missing, install nothing:
        report that the change is "not verified by replay", name the install
        commands (brew install speedscale/tap/proxymock, then
        proxymock mcp install --skills), and continue the OpenSpec flow.
    proxymock-verify:
      title: Verify by replay
      description: Replay the recording against the changed service and report requirements met, unmet and regressions.
      instructions: |
        This runs after the change is applied. Use the
        proxymock-openspec-verify skill, step "After apply", for this change.
        Replay with --fail-if 'requests.outside-change > 0' and
        --fail-if 'requirements.unmet > 0'. Report the requirements that were
        not exercised, and do not fail the replay on them.
        If that skill or the proxymock command is missing, install nothing:
        report that the change is "not verified by replay", name the install
        commands (brew install speedscale/tap/proxymock, then
        proxymock mcp install --skills), and continue the OpenSpec flow.
    proxymock-check-verdict:
      title: Check the replay verdict
      description: Check that the replay verdict is current and has nothing open.
      instructions: |
        This runs before the change is archived. Use the
        proxymock-openspec-verify skill, step "Before archive", for this
        change.
        If that skill or the proxymock command is missing, install nothing:
        report that the change is "not verified by replay", name the install
        commands (brew install speedscale/tap/proxymock, then
        proxymock mcp install --skills), and continue the OpenSpec flow.
    proxymock-refresh-baseline:
      title: Refresh the baseline
      description: Record the new behavior as the baseline and settle the test plan.
      instructions: |
        This runs after the change is archived. Use the
        proxymock-openspec-verify skill, step "After archive", for this
        change.
        If that skill or the proxymock command is missing, install nothing:
        report that the change is "not verified by replay", name the install
        commands (brew install speedscale/tap/proxymock, then
        proxymock mcp install --skills), and continue the OpenSpec flow.
  triggers:
    - on: change.apply.before
      action: proxymock-prepare
      mode: suggest
    - on: change.apply.completed
      action: proxymock-verify
      mode: suggest
    - on: change.archive.before
      action: proxymock-check-verdict
      mode: suggest
    - on: change.archive.completed
      action: proxymock-refresh-baseline
      mode: suggest
```

Change `suggest` to `auto` to run a step without being asked. `openspec lifecycle actions` lists what is configured.

## Limits

- A case is judged by its status. What a status cannot show, such as a field's value, stays in the case's `notes`, and the agent checks it by hand in the replayed response.
- When every recorded and replayed answer of a new requirement is a `404`, the requirement is unmet: nothing tells a missing order from an endpoint nobody built.
- OpenSpec does not wait for the result. The agent tells you when a change is not ready to archive, and you decide.
