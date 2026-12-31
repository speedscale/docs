---
title: Agent skills
description: "The agent skills Speedscale publishes for AI coding agents, what each one is for, and a prompt that installs them all."
sidebar_position: 6.5
---

# Agent skills

Speedscale publishes agent skills that teach an AI coding agent (Claude Code, OpenAI Codex, GitHub Copilot, Google Antigravity, Amazon Kiro, Cursor, Gemini CLI, OpenCode, or any agent that can read a URL) how to install, run, tune, and test with Speedscale and proxymock.

Every skill ships inside proxymock and is mirrored to the [speedscale/skills](https://github.com/speedscale/skills) repository on each proxymock release, so both always match. This page lists what each one is for. Follow a skill's link for its full instructions.

The local skills need [proxymock](./getting-started/installation.md) installed. Cloud replays also need a Speedscale account.

[Watch automatic testing with proxymock MCP skills on YouTube](https://www.youtube.com/watch?v=2SW9cLmQU-U).

<iframe title="Automatic testing with proxymock MCP skills" src="https://www.youtube.com/embed/2SW9cLmQU-U?rel=0&modestbranding=1" width="640" height="360" style={{minHeight: 0}} frameBorder="0" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen></iframe>

## Install the skills

Paste this prompt into your coding agent:

```text
Install the Speedscale agent skills from https://github.com/speedscale/skills. If you are Claude Code, run `/plugin marketplace add speedscale/skills` and then `/plugin install speedscale@speedscale-skills`. If you are Codex, run `codex plugin marketplace add speedscale/skills` and then `codex plugin add speedscale@speedscale-skills`. If you are GitHub Copilot, Google Antigravity, Amazon Kiro, Cursor or another agent, run `npx skills add speedscale/skills -y -a <agent>` with your agent id (`github-copilot`, `antigravity`, `kiro-cli` or `cursor`). If none of these works, download every folder under skills/ in that repo into your skills directory. Then list the skills you installed and what each is for.
```

[Set up your agent](#set-up-your-agent) below has the same steps per agent, run by hand.

If you already have proxymock, select a client explicitly: `proxymock mcp install --client claude-code --skills` installs MCP and bundled skills for that client in the current project. Use `--skills-only` to omit MCP, `--scope user` for a global installation, and `--dry-run` to preview paths. Managed installs preserve edited or unowned files. Inspect project skills with `proxymock mcp skills list --dir ./.claude/skills`. The separate `proxymock mcp skills export --dir <directory>` command writes to an explicit directory and replaces existing files.

In Codex or the ChatGPT desktop app, install the plugin from a shell with `codex plugin marketplace add speedscale/skills` and `codex plugin add speedscale@speedscale-skills`, then restart the app. These commands need the Codex CLI (`npm install -g @openai/codex`). To pick up skills from a newer proxymock release, run `codex plugin marketplace upgrade speedscale-skills`. The [Codex section of the skills README](https://github.com/speedscale/skills#codex-and-the-chatgpt-desktop-app) has the full steps. The ChatGPT web and mobile apps can't run the skills, because the skills run proxymock commands on your machine.

## Set up your agent

Each agent needs the skills and, for the local skills, the proxymock MCP server. Run the commands from your project directory, then restart the agent or start a new chat so it loads them.

| Agent | Install the skills | Connect the proxymock MCP server |
| --- | --- | --- |
| Claude Code | `/plugin marketplace add speedscale/skills`, then `/plugin install speedscale@speedscale-skills` | `proxymock mcp install --client claude-code` (add `--skills` to install the bundled skills instead of the plugin) |
| OpenAI Codex | `codex plugin marketplace add speedscale/skills`, then `codex plugin add speedscale@speedscale-skills` | `proxymock mcp install --client codex` (writes `.codex/config.toml`) |
| GitHub Copilot | `npx skills add speedscale/skills -a github-copilot` (installs into `.agents/skills/`) | In VS Code: `proxymock mcp install --client vscode` (writes `.vscode/mcp.json`). In Copilot CLI: `proxymock mcp install --client copilot` (writes `.github/mcp.json`). |
| Google Antigravity | `proxymock mcp install --client antigravity --skills` installs the skills into `.agents/skills/` along with the MCP server. `npx skills add speedscale/skills -a antigravity` also works. | `proxymock mcp install --client antigravity` (writes `.agents/mcp_config.json`) |
| Amazon Kiro | `proxymock mcp install --client kiro --skills` installs the skills into `.kiro/skills/` along with the MCP server. `npx skills add speedscale/skills -a kiro-cli` also works. | `proxymock mcp install --client kiro` (writes `.kiro/settings/mcp.json`) |
| Cursor | `npx skills add speedscale/skills -a cursor` (installs into `.agents/skills/`) | `proxymock mcp install --client cursor` (writes `.cursor/mcp.json`) |

Gemini CLI, OpenCode, Kilo Code and Hermes Agent also have a `proxymock mcp install --client` value (`gemini`, `opencode`, `kilo-code`, `hermes-agent`), and `npx skills add speedscale/skills` installs the skills for them. Any other agent that supports MCP can use the config block that `proxymock mcp json` prints. See [Model Context Protocol (MCP)](./how-it-works/mcp.md) for scopes, dry runs and removal.

## Prompts in the dashboard

The Speedscale dashboard offers ready-made prompts wherever a task starts. Each one names the skill to use, carries the IDs and your Speedscale host, and tells the agent what to ask you before it acts. Paste it into your agent from your project directory. A prompt never contains your API key or other secrets.

| Where | What the prompt does |
| --- | --- |
| Home | Installs Speedscale with `install-speedscale`. |
| Add Service dialog | Adds a service with `record-traffic`. Before you pick a workload, the agent asks which service and where it runs, and the prompt names your connected clusters. After you pick a workload, the prompt names its cluster, namespace, and workload. The agent asks before it turns on capture or restarts a workload, and it leaves cluster capture on when it finishes, so the service keeps sending traffic. It then tells you how to turn capture off. |
| Add Service, Kubernetes, No Operator Installed | Installs the operator with `install-speedscale`, as an alternative to the Helm command. |
| Add Service, Kubernetes, Record Locally | Records your service on your machine with `record-traffic`. The recording stays in your project directory. |
| Add Service, Start from code or a load test | Sets up phase 1 of `continuous-validation` for a service Speedscale has never captured: the agent builds the first recording from an existing load test, an API collection, a spec, or the code, and gates CI on it. |
| Service page | **Validate this service automatically** offers both phases of `continuous-validation`: phase 1 locally and in CI with no cluster, and phase 2 on a daily Speedscale schedule in the service's cluster, which needs the Maintainer role. Once a schedule replays the service, the page names it instead. See [Validate a service continuously](./guides/continuous-validation.md). |
| Snapshot and report pages | Ranks the prompts that fit the snapshot or report, such as analyzing a report, tuning the tests, or turning a snapshot into a regression test. Open them from the page or from **More actions** > **Use with coding agent**. |
| Replay launcher and replay wizard | **Copy agent prompt** next to the command runs exactly the command shown with `run-snapshot-replay` and follows it to a result. It is unavailable when the command cannot express the form (for example JWT resigning, an edited test config that has not been saved, or a debug run) and when a target URI includes credentials. |

The prompts start in **Fetch skill** style, which tells the agent to download the skill first and works in any agent. If you already installed the skills, switch to **Skill installed** for a shorter prompt. The dashboard remembers your choice in this browser.

## Prompts in proxymock web

proxymock web offers the same catalog for the recording or replay open on the **Requests** page: open **Actions** > **Use with coding agent**. The titles, the skills and the order follow the dashboard's, and the prompts name the directory in your workspace rather than a snapshot or report ID, so no Speedscale account is needed. A recording gets the snapshot prompts, such as turning it into a regression test or tuning the tests; a replay gets the report prompts, such as analyzing it or re-running it. **Fetch skill** and **Skill installed** work as in the dashboard, and proxymock web remembers your choice.

## Set up

| Skill | Use it to |
| --- | --- |
| [install-speedscale](https://github.com/speedscale/skills/tree/main/skills/install-speedscale) | Install the `speedctl` and `proxymock` CLIs and the Speedscale Operator, set up your API key, verify the install, and connect the proxymock MCP server to your agent. It also handles upgrades, repairs, and uninstalls. |

## Run and tune replays

These skills work with Speedscale cloud snapshots and with local proxymock recordings.

| Skill | Use it to |
| --- | --- |
| [run-snapshot-replay](https://github.com/speedscale/skills/tree/main/skills/run-snapshot-replay) | Run a snapshot or recording as a replay where it was recorded, on your machine, in a cluster through your kubeconfig, or through Speedscale cloud, and follow it to a result. In a cluster it runs as a regression check or a load test with a test config's goals. |
| [tune-snapshot-replay](https://github.com/speedscale/skills/tree/main/skills/tune-snapshot-replay) | Tune the tests: loop on a replay until its responses are accurate, changing one thing per run (test config assertions, volatile fields, ids created during the session) and keeping or reverting it. Mock problems go to `improve-mock-match-rate`. |
| [analyze-replay-report](https://github.com/speedscale/skills/tree/main/skills/analyze-replay-report) | Explain a cloud report or a local replay run: why it passed or failed, the first failing response, and what to do next. |
| [improve-mock-match-rate](https://github.com/speedscale/skills/tree/main/skills/improve-mock-match-rate) | Tune the mocks for any technology (HTTP, SQL, Redis, Kafka, gRPC, and so on). It applies match-rate fixes offline, can re-run the snapshot against the same workload, compares recorded with mocked traffic, and fixes each discrepancy by its kind. |

## Test with recorded traffic

These skills form the proxymock quality loop. They run locally and need no Speedscale Cloud account. Start with `quality-loop` if you are not sure which one applies.

| Skill | Use it to |
| --- | --- |
| [quality-loop](https://github.com/speedscale/skills/tree/main/skills/quality-loop) | Pick the right skill or proxymock command for a task, take a service from no recording to a first regression gate, and check that your environment is ready. |
| [continuous-validation](https://github.com/speedscale/skills/tree/main/skills/continuous-validation) | Set up recurring validation of a service graded on the readiness scorecard: first a gate in CI on every change and nightly, with no cluster, then a daily Speedscale schedule in the service's cluster. It writes the operator install request for your DevOps team when you cannot install it. |
| [record-traffic](https://github.com/speedscale/skills/tree/main/skills/record-traffic) | Record a service's inbound and outbound traffic, including its databases, by wrapping it with `proxymock record`, or record a Kubernetes workload with eBPF capture and pull the traffic into the workspace, then confirm every dependency was captured. |
| [proxymock-regression-test](https://github.com/speedscale/skills/tree/main/skills/proxymock-regression-test) | Replay a recording at your service and fail on status or body changes against a known-good baseline. A cluster workload goes to `run-snapshot-replay` in its regression mode. |
| [test-plan](https://github.com/speedscale/skills/tree/main/skills/test-plan) | Turn a PRD, a ticket or a code change into a [test plan](./guides/test-plans.md) of requirements and the requests that test them, close the gaps the recording leaves (bad-input and wrong-credential requests come from [request variations](./guides/request-variations.md)), and replay with the plan to report whether each requirement was met. |
| [proxymock-openspec-verify](https://github.com/speedscale/skills/tree/main/skills/proxymock-openspec-verify) | [Verify an OpenSpec change](./guides/openspec.md) by replay: import its requirements, record a baseline before the code changes, and report requirements met and unmet and the differences nobody asked for. |
| [proxymock-openspec-baseline](https://github.com/speedscale/skills/tree/main/skills/proxymock-openspec-baseline) | Write the first [OpenSpec specs for an existing service](./guides/openspec.md#write-specs-for-a-service-you-already-have) from its recorded traffic, as a change you review. |
| [proxymock-verify-fix](https://github.com/speedscale/skills/tree/main/skills/proxymock-verify-fix) | Prove a bug fix by replaying the incident traffic at the fixed build. |
| [proxymock-contract-test](https://github.com/speedscale/skills/tree/main/skills/proxymock-contract-test) | Check traffic against an OpenAPI spec, or mock a dependency from its spec before you have a recording. |
| [proxymock-chaos-mock](https://github.com/speedscale/skills/tree/main/skills/proxymock-chaos-mock) | Make a mocked dependency return errors, slow responses, corrupt bodies, or connection faults to test retries and timeouts. |
| [proxymock-load-test](https://github.com/speedscale/skills/tree/main/skills/proxymock-load-test) | Replay recorded traffic with parallel virtual users and report latency percentiles, throughput, and match rate. A cluster workload goes to `run-snapshot-replay` in its load mode. |
| [proxymock-perf-container](https://github.com/speedscale/skills/tree/main/skills/proxymock-perf-container) | Load-test one service with its dependencies mocked, and tell an app limit from a test harness limit. |
| [proxymock-compare-results](https://github.com/speedscale/skills/tree/main/skills/proxymock-compare-results) | Compare two replays or recordings and show what regressed, improved, or stayed the same. |
| [proxymock-summarize-recording](https://github.com/speedscale/skills/tree/main/skills/proxymock-summarize-recording) | Summarize a recording: hosts, endpoints, methods, status codes, and volume. |
| [browser-journey-tests](https://github.com/speedscale/skills/tree/main/skills/browser-journey-tests) | Port a web app's Playwright tests, or write a first set, and run them as [browser journeys](../guides/browser-journeys/index.md) with a regression gate and web-vitals budgets, on your machine, in a hosted test environment, or in a cluster. |
| [browser-isolation-test](https://github.com/speedscale/skills/tree/main/skills/browser-isolation-test) | Build an [isolation test](../guides/browser-journeys/isolation-test.md) of a frontend: its Playwright journeys drive the real frontend with every backend call answered from one recording, so the test replays on a laptop, in CI or in Kubernetes with no backend connected. |
| [service-isolation-test](https://github.com/speedscale/skills/tree/main/skills/service-isolation-test) | Build an isolation test of a backend service: the real service runs, recorded requests are replayed at it, and every database, queue, and API it calls is answered from the same recording. It asks where the test should run, then builds it on your machine and in CI with proxymock, or in a Kubernetes cluster, which needs a Speedscale account. It then proves that the test fails when it should. |

## Removed skills

- `proxymock-replay-tuning` was folded into `improve-mock-match-rate`. If your agent still lists it, install the skills again to pick up the current set.

## Related

`install-speedscale` can connect the proxymock MCP server to your agent. It asks which client and scope you want, previews the paths, and installs only that selection. See [Model Context Protocol (MCP)](./how-it-works/mcp.md) for how that server works.
