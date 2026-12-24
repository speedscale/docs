---
title: Install proxymock CLI
description: "Install and initialize the proxymock command-line tool on macOS, Linux, or Windows to record traffic, mock dependencies, and replay tests."
keywords: [CLI, proxymock, command line, installation]
sidebar_position: 2
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import MacCLIInstall from './installation/\_cli_macos.mdx'
import LinuxCLIInstall from './installation/\_cli_linux.mdx'
import WindowsCLIInstall from './installation/\_cli_windows.mdx'
import BinaryCLIInstall from './installation/\_cli_binary.mdx'
import ProxymockLanguageLinks from '@site/src/components/ProxymockLanguageLinks';
import AgentInstall from './installation/_agent_install.mdx'

# Install proxymock CLI

Install proxymock to record traffic, mock dependencies, and replay tests. The same CLI supports local, CI/CD, Kubernetes, and cloud workflows. For a local workflow, start here and continue with the [proxymock CLI quickstart](./quickstart/quickstart-cli.md).

Looking for `speedctl install` or platform resource commands? See [Install speedctl CLI](/getting-started/installation/install/cli/) or [choose a command-line tool](/getting-started/command-line-tools/).

## Try the offline order exercise with Node.js

[Run the dashboard and checkout tests](https://github.com/speedscale/mock-lab/blob/841d8d486f2011743ca0f49b3d0902e08b8974dd/languages/node/order-check/README.md) before installing proxymock. The dashboard passes. The recorded order catches a change from `created` to `pending` even though the HTTP codes match. [Download the matching ZIP](https://github.com/speedscale/mock-lab/archive/841d8d486f2011743ca0f49b3d0902e08b8974dd.zip) and extract it before you run the tests.

## Install with your coding agent (recommended) {#install-with-ai-agent}

<AgentInstall />

## Run proxymock with npx or install it with npm {#npm}

Speedscale publishes [`@speedscale/proxymock`](https://www.npmjs.com/package/@speedscale/proxymock). Include the `@speedscale/` scope when installing. The command name is `proxymock`.

Already have proxymock? Run `proxymock --help` and skip the install commands. Both npm and npx can replace an existing binary at `~/.speedscale/proxymock`, even when you only ask for help.

For a new installation, use `npx` to try the CLI without adding a global npm command.

```shell
npx -y @speedscale/proxymock --help
```

To use the `proxymock` commands in these guides, install the package globally if you haven't already installed the CLI another way.

```shell
npm install -g @speedscale/proxymock
proxymock version
```

If you installed with npm, skip the operating system installers and continue to [After installing](#after-installing).

## Install proxymock manually {#install-cli}

Prefer to install it yourself? Pick your OS:

<Tabs>
  <TabItem value="mac" label="macOS">
    <MacCLIInstall />
  </TabItem>
  <TabItem value="linux" label="Linux">
    <LinuxCLIInstall />
  </TabItem>
  <TabItem value="windows" label="Windows">
    <WindowsCLIInstall />
  </TabItem>
  <TabItem value="binary" label="Binary">
    <BinaryCLIInstall />
  </TabItem>
</Tabs>

:::info Coding with AI Tools?
Agent integration is optional and separate from `proxymock init`. Preview a selected client with `proxymock mcp install --client claude-code --skills --dry-run`, then remove `--dry-run` to confirm. Omit `--skills` for MCP only. Project scope is preferred where supported; add `--scope user` for an explicitly requested global installation. See [MCP setup](../how-it-works/mcp.md#install-or-remove-an-agent-integration) for client selection, unattended setup and removal.

:::

## Kerberos cloud proxy

If your outbound proxy requires Kerberos, configure [Kerberos proxy authentication](/reference/proxy_config#local-cli-setup) before running `proxymock init` or other cloud commands.

## After installing

Run `proxymock --help` to verify that the executable is on your PATH. If speedctl is already configured for your account, [reuse its shared configuration](/getting-started/command-line-tools/#credentials). Otherwise proxymock is ready to use: local recording, mocking and replaying need no account, and your recorded traffic stays on your machine.

Add an API key when you want to run proxymock in CI or use Speedscale cloud:

- Run `proxymock init` and use the browser sign-in flow.
- Use `proxymock init --api-key <your key>` only for CI or other headless environments.

For initialization details (enterprise accounts, CI, troubleshooting), see [Initialize API Key](/proxymock/guides/initialize.md).

## Next: run the CLI quickstart

Start with the [proxymock CLI quickstart](/proxymock/getting-started/quickstart/quickstart-cli/) for your first complete record, mock, and replay loop. If you already have a cloud snapshot, [pull and replay it locally](../guides/cloud-snapshot-local.md) instead.

Or follow the [agent tutorial](/proxymock/agent-tutorial/) if you want an agent to perform each step. For language-specific application setup, use the examples below:

<ProxymockLanguageLinks className="space-y-1 mt-3" />
