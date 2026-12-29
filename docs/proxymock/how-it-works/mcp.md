---
description: "Explore the Model Context Protocol (MCP) for proxymock to enable seamless integration with AI tools and enhance your API testing and mocking capabilities."
sidebar_position: 6
---

import MCPProtocolCard from '@site/src/components/Cards/MCPProtocolCard';
import AICodeGenerationCard from '@site/src/components/Cards/AICodeGenerationCard';
import LearningResourcesCard from '@site/src/components/Cards/LearningResourcesCard';
import CommunitySupportCard from '@site/src/components/Cards/CommunitySupportCard';

# Model Context Protocol (MCP)

:::tip
MCP support requires proxymock be installed. **It's free.** Instructions are [here](https://docs.speedscale.com/proxymock/getting-started/installation/).
:::

**proxymock** records API/Database calls going into and out of an app running on your local desktop.

* inbound requests become tests
* outbound requests become service mocks (automatically)
* recordings are portable

You can learn more at [proxymock.io](https://proxymock.io)

An MCP server is built into **proxymock** to let coding agents like [Claude Code](https://claude.com/claude-code), [OpenAI Codex](https://openai.com/codex), [GitHub Copilot](https://docs.github.com/en/copilot/customizing-copilot/extending-copilot-chat-with-mcp), [Google Antigravity](https://antigravity.google), [Amazon Kiro](https://kiro.dev) and [Cursor](https://cursor.com) interact with it, along with Claude Desktop, Gemini CLI and OpenCode. Once installed, you will be able to interact with proxymock using your normal chat interface. This is made possible by the [Model Context Protocol](https://modelcontextprotocol.io).

Installation instructions for proxymock are [here](https://docs.speedscale.com/proxymock/getting-started/installation/) (it's really easy)

## MCP at a Glance

MCP is a lightweight, open protocol that standardizes how AI applications (IDEs, chat apps) connect to capability providers (like proxymock). It defines a small set of API types so tools can interoperate:

- Tools: Callable functions with typed inputs/outputs that models can invoke autonomously (e.g., "start_mock", "record_traffic"). The AI decides when to call these.
- Prompts: Parameterized prompt templates that users explicitly select, often surfaced as slash commands (e.g., "generate test from capture"). User-controlled, not auto-invoked.
- Resources: Read‑only documents or data that can be fetched by URI (e.g., local files, logs, recordings) to ground the model with context.
- Sampling: Allows servers to request LLM completions from the host application, enabling agentic behaviors while maintaining user control.

Together these make agent integrations predictable across different AI applications (Claude Code, OpenAI Codex, GitHub Copilot, Google Antigravity, Amazon Kiro, Cursor) without custom adapters.

For the full list of tools, prompts, and resources the proxymock MCP server exposes — with parameters and read-only markers — see the [MCP Tools & Prompts Reference](./mcp-tools.md).

For the agent skills Speedscale publishes and what each one is for, see [Agent skills](../agent-skills.md).

## Agentic vs IDE Assistants

- Agentic tools (e.g., Claude Code, OpenAI Codex, the Copilot coding agent, Google Antigravity's agent manager, Kiro specs): Plan multi‑step changes, call tools autonomously, and generate cohesive cross‑file updates. Best for scaffolding features, wiring integrations, or orchestrating proxymock actions end‑to‑end.
- Interactive IDE tools (e.g., GitHub Copilot in VS Code, Cursor, the Antigravity and Kiro editors): Offer fast, in‑editor completions and small, targeted edits with strong local context. Best for iterative refactors, filling functions, and polishing code.
- Practical workflow: Use agentic generation to draft broader changes or runnable flows, then rely on IDE assistants for tight iteration, review, and final touches.

proxymock provides support for both types of workflows. For fully agentic workflows you should consider using a full sandbox environment with dedicated resources. This will allow your AI agents to run autonomously without your laptop. 

## Slash Commands vs Natural Language

When interacting with AI assistants via MCP, you can use both **slash commands** and **natural language** to work with proxymock.

- **Slash Commands**: These are structured commands that usually start with a `/` (for example, `/record_my_app` or `/find_breaking_api_changes`). In MCP terminology, slash commands typically invoke **prompts**, predefined templates that you explicitly select. They provide a consistent, repeatable way to trigger specific workflows. Agents that support MCP prompts, such as Claude Code and GitHub Copilot in VS Code, surface them as slash commands in their UI. In any agent you can also ask for a prompt by name.

  - *Example*:
    ```
    /find_breaking_api_changes
    ```
    This invokes a guided workflow that helps you compare recorded and replayed traffic to identify API regressions.

- **Natural Language**: You can describe what you want in plain language (for example, "run a mock server" or "please record all API calls"). The AI interprets your intent and may automatically invoke MCP **tools**—capabilities that the model can call autonomously—or combine multiple actions to fulfill your request. This is flexible and works well for exploratory or multi-step tasks.

  - *Example*:
    ```
    Please start recording all API calls and generate a test for the latest traffic using proxymock
    ```

**When to use which?**

- Use **slash commands** when you want a specific, predefined workflow or template applied consistently.
- Use **natural language** for exploratory work, multi-step tasks, or when you want the AI to determine the best approach.

Most modern AI applications support both approaches, and MCP enables seamless integration of both interaction styles. Try both to see which fits your workflow best!

## Results you can click

In clients that support [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview), these tools show their result as a small page in the chat:

| Page | Tools | What you can do there |
|---|---|---|
| Mock fixes | `mocks` | See the projected match rate, then **Accept** or **Undo** each fix. **Accept all** leaves out the fixes that could return another request's answer. They say why and have their own **Accept anyway** button. |
| Response differences | `response_diff` | See what changed between two runs by endpoint. **Score by meaning** checks whether the responses still mean the same thing. |
| Replay result | `score_replay`, `replay_traffic`, `cloud_replay`, `generate_report`, `pull_report` | Follow a running replay, then read its accuracy, mock match rate, goals, grades and latency. Open the mock fixes or the requests from there, or cancel a cloud replay. |
| Traffic | `search_local_traffic`, `search_traffic`, `compare_rrpair_files`, `send_one`, `protos` | Filter requests, open one, send it to a running app, or compare two side by side. |
| Changes to approve | `recommendations`, `dlp`, `detect_drift` | **Accept** or **Reject** each suggested change, test the rules that hide sensitive data and write redacted copies, or see which fields change between runs. |
| Browser journeys | `browser_journeys` | Read each failed step, accept a finding with a reason, or quarantine a journey and release it. |
| Snapshots and reports | `snapshot`, `cloud_replay` | Find a snapshot or a report in Speedscale cloud, then pull it or open its result. |
| Test configs and plans | `test_config`, `test_config_inspect`, `test_plan` | Copy a built-in config, change its goals and settings, or delete yours. See which cases of a plan the recording covers and hand a gap to the agent. |
| Step-by-step replay | `replay_debug` | Send, skip or resend one request at a time, run until something fails, set a variable, then finish and score. |
| SQL, Kafka and causes | `sql_report`, `kafka_report`, `discover` | Read what changed in the queries, which consumer groups have problems, and which outbound call each request caused. |
| Cluster | `cluster` | Browse workloads, logs and events, start and stop capture, and follow a replay in the cluster or cancel it. Each page names its cluster. |

Ask in plain language, for example "show me the mock fixes for this workspace" or "list my latest replay reports". One page can open another, and **Back** returns to the one before.

The agent still gets the full text result, and any other client shows only that text. The pages load nothing from the network, and a button does what the same tool call from the agent would do. Buttons that change a cluster, delete a config or stop a replay ask for a second click. Buttons that start with **Ask**, and a few others such as **Close this gap** and **Replay against it**, send a question to the agent instead. In a repository whose proxymock CI check protects its mock rules, **Accept** is refused with the reason.

<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem', marginTop: '2rem' }}>
  <MCPProtocolCard />
  <AICodeGenerationCard />
  <LearningResourcesCard />
  <CommunitySupportCard />
</div>

## Install or remove an agent integration

Agent setup is optional and separate from `proxymock init`. It needs no Speedscale account, and neither do the tools that work on this machine. Tools that reach Speedscale cloud do. Select the client and preview the paths before applying changes:

```bash
proxymock mcp install --client claude-code --skills --dry-run
proxymock mcp install --client claude-code --skills
```

Replace `claude-code` with `codex`, `copilot` (GitHub Copilot CLI), `vscode` (GitHub Copilot in VS Code), `antigravity` (Google Antigravity), `kiro`, `cursor`, `claude-desktop`, `gemini`, `opencode`, `kilo-code` or `hermes-agent`. The selected client must be detected. Plain `proxymock mcp install` in a terminal still prompts for each detected client. Interactive confirmation defaults to decline and shows the scope, transport, MCP config path and skills path.

Omit `--skills` for MCP only. Use `--skills-only` for bundled skills without MCP. Skills are supported for Claude Code, Codex, Antigravity, Kiro, Kilo Code and Hermes Agent. Other selected clients receive MCP registration only; install the skills for GitHub Copilot and Cursor with `npx skills add speedscale/skills` (see [Set up your agent](../agent-skills.md#set-up-your-agent)).

### Scope and unattended setup

The default `--scope auto` prefers the current project for Cursor, Claude Code, Copilot, VSCode, Gemini, OpenCode, Codex, Kiro and Antigravity. Other clients use user scope, shown before confirmation. Choose `--scope project` to reject global-only destinations, or `--scope user` when you deliberately want a global integration. Run project setup from the application repository. Skills support project scope only for Claude Code, Codex, Kiro and Antigravity. Kilo Code and Hermes Agent skills are user scope only, and `--scope project` is rejected for them.

Project registrations store the bare `proxymock` command so committed files carry no home-directory paths. Each teammate needs `proxymock` on their `PATH`. Decide deliberately whether to commit or ignore `.mcp.json` and `.claude/skills`.

For unattended setup, `--yes` only skips confirmation and never selects clients. In a non-interactive session such as CI or an agent, confirmation is also skipped when `--client` or `--all-clients` is given:

```bash
proxymock mcp install --client codex --skills --yes
proxymock mcp install --all-clients --yes
```

The second command explicitly selects every detected client and omits skills. `proxymock mcp install --yes` without client selection now exits without writes. Migrate scripts to a named client or an explicit `--all-clients` choice. The older `mcp --install` flag is deprecated; use the scoped subcommand.

Codex project setup writes `.codex/config.toml` and optional `.agents/skills`. The host still decides whether to trust project configuration. Installation never approves hooks or changes host trust settings.

### GitHub Copilot in VS Code

Sign in to GitHub Copilot and open the application folder in VS Code. Select **Copilot** in Chat. Open the Command Palette, run **MCP: Add Server**, and choose **Command (stdio)**. Enter `proxymock mcp run`, name the server `proxymock`, and choose **Global > Copilot Global**. If VS Code cannot find proxymock on Windows, get its executable path with `(Get-Command proxymock.exe).Source` in PowerShell and use that path in the server command. Keep the server on the same host as the Copilot session. [VS Code MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)

On releases that accept `--client copilot`, you can register the server from PowerShell instead:

```powershell
proxymock mcp install --client copilot --scope user --dry-run
proxymock mcp install --client copilot --scope user
```

User scope writes Copilot's `mcp-config.json` under `COPILOT_HOME` or `~/.copilot`. Use it for the VS Code setup above. For GitHub Copilot CLI, project scope writes `.github/mcp.json` in the application folder. Copilot starts proxymock over stdio.

Start a fresh Copilot session in a synthetic training repository. Ask it to run the proxymock `inventory` tool with `offline: true`. Verify that the chat shows the tool invocation and an inventory result. Follow your organization's Copilot MCP policy and confirm that the selected recording can be shared with the model before you use recorded customer data. [Inventory tool reference](./mcp-tools.md#inventory)

### Preserve edits and remove an integration

Managed installation leaves unowned or edited skills unchanged and refuses to overwrite an unowned or edited proxymock MCP entry. Keep the ownership record next to the client config (the config filename plus `.proxymock-install.json`). Older installations without a record remain unchanged; use `proxymock mcp json` for a manual config block instead of deleting unfamiliar entries.

To remove owned artifacts, use the same client and scope as the install:

```bash
proxymock mcp uninstall --client claude-code --skills --dry-run
proxymock mcp uninstall --client claude-code --skills
```

Omit `--skills` to remove only the MCP registration. Edited files and unrelated client settings remain. Initializing or upgrading the CLI does not silently restore removed integrations.

### Network transport and manual setup

Local stdio is the default. To serve HTTP on the same machine, use matching settings on the server and installer:

```bash
proxymock mcp run --http --port 7799
proxymock mcp install --client claude-code --http --port 7799
```

The installer writes `http://localhost:7799/mcp`. The server listens on `127.0.0.1` only, and it refuses requests whose `Host` or `Origin` header names another site, so a web page you visit cannot call it.

On a remote dev box or container, pick the address with `--host` and set an access token with `--token` or `PROXYMOCK_MCP_TOKEN`. A server that listens beyond loopback requires the token, and it prints a random one at startup when you set none.

```bash
PROXYMOCK_MCP_TOKEN=<token> proxymock mcp run --http --host 0.0.0.0 --port 7799
```

Print the config block with `proxymock mcp json --http --port 7799`, change the URL to an address the client can reach, and add an `X-Proxymock-Token` header with the token. The older `--sse` transport is deprecated.

A client that sends its own Speedscale API key as `Authorization: Bearer <api-key>` runs as that key's user, and a key that does not resolve gets no cloud access. A client that sends no key uses the login of the machine that runs the server.

The same port also serves a [REST API](../guides/rest-api.md) under `/v1` for CI jobs and scripts, with the same token and API key headers.

Restart the selected agent after setup. For clients the installer does not recognize, `proxymock mcp json` prints a config block without changing files.

### Google Antigravity

`proxymock mcp install --client antigravity` writes `.agents/mcp_config.json` in the project, or `~/.gemini/config/mcp_config.json` with `--scope user`. With `--skills`, the skills go to `.agents/skills/` or `~/.gemini/config/skills/`. The installer detects Antigravity from `~/.gemini/antigravity`, `~/.gemini/antigravity-cli` or an existing `~/.gemini/config/mcp_config.json`; a Gemini CLI home alone does not count. Antigravity has no legacy SSE mode, so `--sse` writes the Streamable HTTP endpoint as `serverUrl`. Reload the window or start a new chat after setup.
