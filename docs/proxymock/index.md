---
title: proxymock overview
sidebar_label: proxymock overview
description: "Use proxymock CLI, web, or MCP to record traffic, mock dependencies, and replay tests locally, in Kubernetes, or through Speedscale Cloud."
sidebar_position: 1
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import MacCLIInstall from './index/\_cli_macos_minified.mdx'
import LinuxCLIInstall from './index/\_cli_linux_minified.mdx'
import WindowsCLIInstall from './index/\_cli_windows_minified.mdx'
import ProxymockLanguageLinks from '@site/src/components/ProxymockLanguageLinks';
import AgentInstall from './getting-started/installation/_agent_install.mdx'
import { 
  QuickstartCard, 
  FAQCard, 
  HelpCard, 
  ReferenceCard, 
  EnterpriseCard 
} from '@site/src/components/Cards';

# proxymock overview

proxymock records traffic, mocks dependencies, and replays tests from the CLI, a local web UI, or an AI agent through MCP. It supports local, Kubernetes, and cloud workflows. Start with an agent tutorial or the [proxymock CLI quickstart](./getting-started/quickstart/quickstart-cli.md).

Looking for speedctl platform setup or deciding which CLI to install? See [Command-line tools: proxymock and speedctl](/getting-started/command-line-tools/).

## [Let your coding agent do it](./agent-tutorial/index.md) {#agent-tutorial}

In the agent tutorials, your coding agent does every step while you paste one prompt per chapter into Claude Code, OpenAI Codex, GitHub Copilot, Google Antigravity, Amazon Kiro or Cursor. Both use a demo orders service in Go, Java, Python or Node.js.

- **[On your machine](./agent-tutorial/index.md):** the agent installs proxymock, records the service, tunes its mocks and tests, runs a regression test and a performance test, then repeats the loop on a second service standing in for your own. About 25 minutes of agent work.
- **[In your Kubernetes cluster](./agent-tutorial-cluster/index.md):** the same loop against a workload in a cluster. The agent installs the Speedscale operator (in a local minikube cluster if you have none), records the workload with eBPF capture, and replays it in the cluster as a regression test and a load test.

## Getting started in 30 seconds {#getting-started}

<AgentInstall />

Have Node.js? [Install `@speedscale/proxymock` with npm](./getting-started/installation.md#npm) or pick your operating system below.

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
  <TabItem value="binary" label="Other (Detailed)">
    For other operating systems and more detailed instructions, see the [installation](./getting-started/installation.md) instructions.
  </TabItem>
</Tabs>

Having issues? See advanced [installation](./getting-started/installation.md).

## Language-specific guides

<ProxymockLanguageLinks className="space-y-1 mt-3" />

## What proxymock does for you

- **Observability into API and database payloads**: Get an instant list of all calls going into and out of your app. proxymock records full-fidelity payloads without OpenTelemetry or other code changes.

- **Writes tests and mocks**: Instantly create tests and mocks by recording inbound requests and outbound requests while your app runs.

- **Pair tester for your AI**: Let your AI run its own realistic tests and isolation experiments so it can check its work and do more before interrupting you.

- **Replicates production environments**: Instanly replicate a remote Kubernetes/ECS/VM environment to get real user requests, databases and other dependencies on your desktop.

## Security profile

- **Local by default**: proxymock recordings stay on your machine unless you explicitly push or share them.
- **Controlled cloud options**: when you need centralized workflows, you can pair proxymock with Speedscale cloud or BYOC models based on your security boundary.
- **PII controls in platform workflows**: for in-cluster ingest, use Speedscale [DLP](/guides/dlp/) to redact sensitive fields before data leaves your environment.

## Why you'll love it

- **Human and AI readable markdown format** - Get full visibility into your app's inbound and outbound requests in a format that works for LLMs and humans. Once you have a full fidelity recording of how your app behaves you can start to understand how it works.

- **Works with APIs, databases and even gRPC** - Record and playback a wide variety of protocols include HTTP, Postgres, gRPC, AWS services, GCP services and [more](../reference/technology-support.md). Instead of standing up a test environment for Postgres, just record off the network and create a Postgres simulation with exact data.

- **Web UI** - proxymock :heart: s both vim and GUI users. Navigate your traffic in the local `proxymock web` UI or view requests directly with an IDE.

- **MCP inegration** - proxymock makes its tools available via MCP. Check out our YouTube [channel](https://www.youtube.com/@speedscale) for prompt ideas that let your LLM use proxymock to analyze bugs.

proxymock runs entirely on your machine. The first time you run it you'll register a valid email to activate it (via `proxymock init`); it's free and your recorded traffic stays local. If you later want to deploy any of these [mocks](/reference/glossary.md#mock) or [tests](/reference/glossary.md#test) in the cloud or CI/CD, use that same **free** account [here](https://app.speedscale.com/signup).

<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem', marginTop: '2rem' }}>
  <QuickstartCard />
  <FAQCard />
  <HelpCard />
  <ReferenceCard />
  <EnterpriseCard />
</div>
