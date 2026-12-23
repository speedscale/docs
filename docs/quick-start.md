---
description: "Install Speedscale with API key and operator setup, using eBPF collection by default and goproxy sidecars when eBPF is not available."
sidebar_position: 0
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import CLIInstall from './getting-started/installation/install/_cli_install.mdx'
import AgentInstall from './getting-started/installation/install/_agent_install.mdx'

# Quick Start

:::info Local installation
For local development and testing without a cloud cluster, use **proxymock** to run a local mock server and generate tests from your traffic. Follow [Install proxymock CLI](/proxymock/getting-started/installation/) and the [proxymock CLI quickstart](/proxymock/getting-started/quickstart/quickstart-cli/). For help choosing between proxymock and speedctl, see [Command-line tools](/getting-started/command-line-tools/).
:::

:::tip Security options
- **Local-first:** proxymock keeps recording local by default for desktop workflows. See [Data and Privacy](/proxymock/how-it-works/data_and_privacy/).
- **Enterprise isolation:** use [Bring Your Own Cloud (BYOC)](/byoc/) when data residency and cloud boundary control are required.
- **Sensitive data controls:** enable [DLP](/guides/dlp/) so sensitive fields are redacted before data leaves your network.
:::

This guide walks through installing Speedscale into a new environment. After completing these steps the Speedscale Operator will be installed in your cluster and you should continue on to the [tutorial](./getting-started/tutorial.md) to record, replay and view results for a demo application.

:::warning Sidecar capture is deprecated for cluster-wide installs
Sidecar capture is deprecated for cluster-wide operator installs and is the capture method for [namespace-scoped installs](/getting-started/installation/install/kubernetes-namespaced). For cluster-wide traffic collection, use the [eBPF collector](/reference/ebpf-traffic-collection). With the cluster-wide operator, use goproxy sidecars only for an existing deployment or when your environment does not meet the eBPF requirements.
:::

Speedscale is tested with apps hosted on the local desktop all the way up to high scale enterprise Kubernetes clusters. If this is your first time working with Speedscale, it's easiest to just run on your local desktop and record traffic from a local process. Keep in mind that it is very common to record traffic in one environment (like a production Kubernetes cluster) and replay it somewhere else (like a local mock server).

## Install with your coding agent (recommended) {#install-with-ai-agent}

<AgentInstall />

## Prefer to install manually? {#install-manually}

The rest of this guide walks through the same install by hand:

1. Retrieve your API Key
2. Install speedctl CLI (optional for Helm installation)
3. Install Operator (if required)
4. Verify Installation
5. Capture and replay traffic against a demo app

## Retrieve your API Key

:::tip Cluster API key
For Kubernetes deployments, use a service account API key from [Tenant Settings](https://app.speedscale.com/tenant) instead of a personal key, so cluster access is not tied to an employee's account. Ask a tenant admin to create one if needed.
:::

Copy the service account API key and use it as `apiKey` in the Helm commands below, or paste it when prompted by `speedctl install`.

## Install speedctl CLI (optional) {#install-cli-optional}

<CLIInstall />

## Install Speedscale Operator (optional)

If you are running Speedscale on your local desktop, you should continue directly to the [tutorial](./getting-started/tutorial.md). The rest of this document is focused on installing a Kubernetes-based demo.

For GKE Autopilot, follow the [Autopilot install guide](./getting-started/installation/install/gke-autopilot.md) before running Helm. For GKE Standard, EKS Standard, or minikube, use the steps below. For other environments, check the [platform-specific install guides](./getting-started/installation/install/README.md).

<Tabs>

<TabItem value="helm" label="Helm" default>

Make sure you have [Helm 3](https://helm.sh/docs/intro/install/) installed. Then,

```
helm repo add speedscale https://speedscale.github.io/operator-helm/
helm repo update
helm install speedscale-operator speedscale/speedscale-operator \
	-n speedscale \
	--create-namespace \
	--set apiKey=<YOUR-SPEEDSCALE-API-KEY> \
	--set clusterName=<YOUR-CLUSTER-NAME>
```

Navigate to the [Helm repository](https://github.com/speedscale/operator-helm/blob/main/README.md)
for all configuration options available for the Helm chart.

</TabItem>

<TabItem value="cli" label="speedctl (Mac/Linux)">

Run `speedctl install`, choose "Kubernetes" and follow the prompts.

The install wizard will walk you through installing the
[Speedscale Kubernetes Operator](./getting-started/installation/install/kubernetes-operator.md).

Recommended next step: enable the [eBPF collector](/reference/ebpf-traffic-collection)
to capture traffic in Kubernetes without proxies or app changes. If your
environment or workload cannot use eBPF, fall back to the
[Sidecar installation](./getting-started/installation/sidecar/install.md).

### (Optional) Adding Image Pull Secrets

If you need custom image pull secrets (for example, if you're re-hosting
Speedscale images in a dedicated registry), you may provide one or more secret
names with the `--imgpullsecrets` argument, and the secrets will be attached to
the service account.

```
speedctl install --imgpullsecrets my-secret1,my-secret2p
```

</TabItem>

<TabItem value="cli_windows" label="speedctl (Windows)">

If using Kubernetes run `speedctl install`, choose "Kubernetes" and follow the prompts.
The install wizard will walk you through installing the
[Speedscale Kubernetes Operator](./getting-started/installation/install/kubernetes-operator.md).

Recommended next step: enable the [eBPF collector](/reference/ebpf-traffic-collection)
to capture traffic in Kubernetes. If eBPF is not suitable for your
workload or kernel, use the [Sidecar installation](./getting-started/installation/sidecar/install.md) instead.

Speedscale can also be used with [Docker](./getting-started/installation/install/docker.md) and [locally with proxymock](/proxymock/getting-started/quickstart/quickstart-cli/).

</TabItem>

<TabItem value="argocd" label="ArgoCD">

Use the following ArgoCD manifest as an example. Make sure to use the latest `targetRevision` as shown on the [Helm repository](https://github.com/speedscale/operator-helm/blob/main/README.md).

```
project: default
source:
  repoURL: 'https://speedscale.github.io/operator-helm/'
  targetRevision: <YOUR-VERSION>
  helm:
    parameters:
      - name: apiKeySecret
        value: speedscale-apikey
    values: |-
      apiKeySecret: speedscale-apikey
      clusterName: <YOUR-CLUSTER-NAME>
  chart: speedscale-operator
destination:
  namespace: speedscale
  name: in-cluster
syncPolicy:
  automated: {}
  syncOptions:
    - CreateNamespace=true
```

</TabItem>

<TabItem value="gitops" label="GitOps">

:::caution

Installing via `helm install` is preferred as different GitOps engines treat Helm charts differently and Helm guarantees an order of operations during the install.

:::

You can generate manifests either via Helm or [speedctl CLI](./getting-started/installation/install/cli.md).

```
helm template speedscale-operator speedscale/speedscale-operator \
	-n speedscale \
	--create-namespace \
	--set apiKey=<YOUR-SPEEDSCALE-API-KEY> \
	--set clusterName=<YOUR-CLUSTER-NAME> > ./speedscale-operator.yaml
```

Then store `speedscale-operator.yaml` in git so it is deployed to your cluster.

</TabItem>

</Tabs>

### Verify Installation

Make sure the operator pods are running properly:

```
kubectl -n speedscale get pods
```

Note: The Operator will start at least 2 pods (the operator itself and the Speedscale Forwarder) after it starts. On your cluster the ids of the pods will be different.

```
NAME                                    READY   STATUS    RESTARTS   AGE
speedscale-forwarder-xxxxxxxxxx-xxxxx   1/1     Running   0          5s
speedscale-operator-xxxxxxxxxx-xxxxx    1/1     Running   0          15s
```

:::tip

If you have any issues installing, check out the [troubleshooting guide](./getting-started/installation/install/troubleshooting.md) or contact support on [slack](https://slack.speedscale.com)

:::

# Next Steps

For the proxymock CLI path, continue with [cluster capture and replay commands](/proxymock/guides/cluster/). If proxymock is not installed yet, [install it first](/proxymock/getting-started/installation/); the platform agent install already installs it.

At this point Speedscale is present in your cluster and you are now ready to target workloads for record and playback. If this is your first installation please continue using our multi-platform [tutorial](./getting-started/tutorial.md) for a full walkthrough.

If you're already an expert you can click the `Add Service` button in the UI to target workloads for capture. Prefer enabling the [eBPF collector](/reference/ebpf-traffic-collection); if not possible, add sidecars [manually](./getting-started/installation/sidecar/install.md).
