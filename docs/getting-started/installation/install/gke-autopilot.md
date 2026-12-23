---
title: GKE Autopilot
description: The complete guide to running Speedscale on GKE Autopilot. Covers both capture paths — eBPF via a customer-owned WorkloadAllowlist (support request, org policy, AllowlistSynchronizer) and sidecar dual proxy mode — plus the Autopilot-specific Helm values required to pass Warden admission.
sidebar_position: 12
---

# Working with GKE Autopilot

[GKE Autopilot](https://cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview) is Google's fully managed mode for GKE. Autopilot blocks privileged workloads by default through its Warden admission controller. The Speedscale eBPF capture agent (`nettap`) needs Linux capabilities, host namespace access, and a few `hostPath` mounts that Warden rejects unless the workload is explicitly allowed.

## Capture Options on Autopilot

Autopilot's restrictions affect how Speedscale captures traffic. There are two supported approaches — pick one:

- **eBPF capture** (the main path on this page). A privileged `nettap` DaemonSet captures traffic for whole namespaces. It needs a **customer-owned [WorkloadAllowlist](https://cloud.google.com/kubernetes-engine/docs/how-to/autopilot-privileged-allowlists)** to admit the privileged pods, which requires a one-time Google Cloud eligibility request (about one week of lead time). Best for broad, low-touch capture across many workloads.
- **[Sidecar capture (dual proxy mode)](#sidecar-capture-dual-proxy-mode)** (deprecated for cluster-wide installs). A per-workload sidecar proxy retained for existing deployments and clusters that cannot obtain a WorkloadAllowlist. Autopilot forbids the sidecar's transparent proxy, so it must run in `dual` proxy mode and the app's outbound traffic must be pointed at it.

The rest of this page walks through the recommended eBPF path. Jump to [Sidecar Capture](#sidecar-capture-dual-proxy-mode) only if you need the sidecar fallback.

## Capture for sandboxed workloads

First identify where the application under test runs. If the AI agents run in a sandbox and call an ordinary Kubernetes Deployment, configure capture on the application Deployment.

| Where the application runs | Capture and replay guidance |
| --- | --- |
| Ordinary Kubernetes Deployment outside the sandbox | Use nettap to capture the application and its dependency calls. For supported JVM HTTPS traffic, enable the [Java Agent](#java-agent-notes). |
| Deployment in [GKE Sandbox with gVisor](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/sandbox-pods#limitations) | Host eBPF cannot observe traffic inside the sandbox. The Java Agent captures supported traffic inside the JVM. Chart `2.5.1505` added support for forwarding that capture to nettap from gVisor. Verify a request and its dependency response in Speedscale before you build the mock. For Autopilot with the v2 allowlist, use chart `2.5.1577` or later. |
| [Agent Sandbox](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/machine-learning/agent-workloads) `Sandbox` or `SandboxTemplate` | The operator does not automatically inject capture into these custom resources. Direct replay targeting is unavailable. If the agent calls a separate Deployment, capture that Deployment and replay against it. |
| [Agent Substrate](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/machine-learning/agent-workloads) worker | Capture and replay inside the worker remain unverified. Start with an ordinary Deployment that the worker calls. |

For a first test, choose one dependency called by the application. Capture a known request and response, replay the application request with the dependency mock enabled, and check that the mock served the expected response.

## Prerequisites

- A GCP project with billing enabled.
- A GCP **Organization** with a paid Customer Care tier (Standard or higher). Google requires an Organization resource to purchase any paid support tier, and you need a support case to request WorkloadAllowlist eligibility. A standalone billing account with no Organization (for example a personal account) cannot buy support and cannot complete Step 1.
- Permission to set project org policies.
- A GKE Autopilot cluster on version `1.35.0-gke.0` or later. Older versions reject the allowlist.
- `gcloud`, `kubectl`, and `helm`.
- A Speedscale API key.
- The Speedscale WorkloadAllowlist for your operator chart version, and the AllowlistSynchronizer file.

| File | Operator chart | WorkloadAllowlist name |
| ---- | -------------- | ---------------------- |
| [`workload-allowlist-v2.yaml`](pathname:///gke-autopilot/workload-allowlist-v2.yaml) | `2.5.1577` and later | `speedscale-nettap-capture-v2` |
| [`workload-allowlist-v1.yaml`](pathname:///gke-autopilot/workload-allowlist-v1.yaml) | Older than `2.5.1577` | `speedscale-nettap-capture` |
| [`allowlist-synchronizer.yaml`](pathname:///gke-autopilot/allowlist-synchronizer.yaml) | All | |

Use v2 unless your cluster runs an older chart. v2 no longer allows `NET_ADMIN` on the capture container or `envFrom` on the API key Secret, so Warden rejects older charts under it. v1 admits older charts and `2.5.1577` and later, so it can stay in place while you upgrade (see [Updating Speedscale versions](#updating-speedscale-versions)).

The legacy download at `/gke-autopilot/workload-allowlist.yaml` serves v2. Use the versioned filename for new installs and upgrades.

Set these variables before downloading the files. This example uses v2. For an installed release, check its current version before you change the chart or allowlist. If you need an older chart, set `CHART_VERSION` to that exact version and `ALLOWLIST_FILE` to `workload-allowlist-v1.yaml`.

```bash
export CHART_VERSION="2.5.1577"
export ALLOWLIST_FILE="workload-allowlist-v2.yaml"
curl -fsSLO "https://docs.speedscale.com/gke-autopilot/${ALLOWLIST_FILE}"
curl -fsSLO https://docs.speedscale.com/gke-autopilot/allowlist-synchronizer.yaml
```

Set the remaining variables for the commands below:

```bash
export PROJECT_ID="YOUR_PROJECT_ID"
export REGION="us-central1"
export CLUSTER_NAME="YOUR_CLUSTER_NAME"
export BUCKET_NAME="${PROJECT_ID}-speedscale-autopilot-allowlists"
export SPEEDSCALE_API_KEY="YOUR_SPEEDSCALE_API_KEY"
```

Enable the required APIs:

```bash
gcloud services enable \
  container.googleapis.com \
  storage.googleapis.com \
  cloudresourcemanager.googleapis.com \
  orgpolicy.googleapis.com \
  serviceusage.googleapis.com \
  --project "${PROJECT_ID}"
```

## 1. Request WorkloadAllowlist Eligibility

Create a Google Cloud support case.

- **Category:** GKE / Autopilot
- **Priority:** P3
- **Subject:** `Grant WorkloadAllowlist eligibility for project PROJECT_ID`

Description:

```text
We need to run Speedscale's eBPF-based traffic capture agent, nettap, as a
privileged DaemonSet on GKE Autopilot. The agent requires capabilities BPF,
PERFMON, SYS_ADMIN, SYS_PTRACE, and SYS_RESOURCE, plus hostNetwork, hostPID,
and hostPath mounts for /proc, /sys, and /var/run/netns.

We are requesting eligibility to use customer-owned WorkloadAllowlists.

Project ID: PROJECT_ID
Cluster: CLUSTER_NAME
Region: REGION
```

Stop here until Google confirms the project is eligible for customer-owned WorkloadAllowlists. This usually takes 3 to 7 business days.

## 2. Upload the Speedscale Allowlist

After Google approves the project, create a bucket and upload the allowlist:

```bash
gcloud storage buckets create "gs://${BUCKET_NAME}" \
  --project "${PROJECT_ID}" \
  --location "${REGION}"

gcloud storage cp "${ALLOWLIST_FILE}" \
  "gs://${BUCKET_NAME}/nettap/${ALLOWLIST_FILE}"
```

Grant the GKE service agent read access:

```bash
export PROJECT_NUMBER="$(gcloud projects describe "${PROJECT_ID}" --format='value(projectNumber)')"
export GKE_SERVICE_AGENT="service-${PROJECT_NUMBER}@container-engine-robot.iam.gserviceaccount.com"

gcloud storage buckets add-iam-policy-binding "gs://${BUCKET_NAME}" \
  --member="serviceAccount:${GKE_SERVICE_AGENT}" \
  --role="roles/storage.objectViewer"

gcloud storage buckets add-iam-policy-binding "gs://${BUCKET_NAME}" \
  --member="serviceAccount:${GKE_SERVICE_AGENT}" \
  --role="roles/storage.bucketViewer"
```

The service account must use `container-engine-robot.iam.gserviceaccount.com`.

## 3. Allow the Bucket Path

Set the `container.managed.autopilotPrivilegedAdmission` org policy at the project level. Keep `allowAnyGKEPath: true` to preserve the default GKE-approved allowlists while adding the Speedscale bucket path.

This command replaces the policy's `allowPaths` list. If the project already allows other bucket paths, check them first and add them to the file:

```bash
gcloud org-policies describe container.managed.autopilotPrivilegedAdmission \
  --project "${PROJECT_ID}" --effective
```

```bash
cat > /tmp/speedscale-autopilot-policy.yaml <<EOF
name: projects/${PROJECT_ID}/policies/container.managed.autopilotPrivilegedAdmission
spec:
  rules:
  - enforce: true
    parameters:
      allowAnyGKEPath: true
      allowPaths:
      - gs://${BUCKET_NAME}/*
EOF

gcloud org-policies set-policy /tmp/speedscale-autopilot-policy.yaml \
  --update-mask=spec
```

Wait about 15 minutes before creating or updating the cluster.

## 4. Create or Update the Autopilot Cluster

For a new cluster:

```bash
gcloud container clusters create-auto "${CLUSTER_NAME}" \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --release-channel rapid \
  --autopilot-privileged-admission="gke://*,gs://${BUCKET_NAME}/*"
```

For an existing cluster:

```bash
gcloud container clusters update "${CLUSTER_NAME}" \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --autopilot-privileged-admission="gke://*,gs://${BUCKET_NAME}/*"
```

The `gke://*` entry keeps the default GKE-approved allowlist source enabled. The `gs://${BUCKET_NAME}/*` entry adds your Speedscale allowlist source.

Connect `kubectl`:

```bash
gcloud container clusters get-credentials "${CLUSTER_NAME}" \
  --project "${PROJECT_ID}" \
  --region "${REGION}"
```

## 5. Install the AllowlistSynchronizer

Create a cluster-specific copy of the synchronizer file and apply it:

```bash
sed \
  -e "s/YOUR_PROJECT_NUMBER/${PROJECT_NUMBER}/g" \
  -e "s/YOUR_BUCKET_NAME/${BUCKET_NAME}/g" \
  -e "s/YOUR_ALLOWLIST_FILE/${ALLOWLIST_FILE}/g" \
  allowlist-synchronizer.yaml > /tmp/speedscale-allowlist-synchronizer.yaml

kubectl apply -f /tmp/speedscale-allowlist-synchronizer.yaml
kubectl wait --for=condition=Ready allowlistsynchronizer/speedscale-nettap-sync --timeout=60s
```

Verify the synchronizer and allowlist were created:

```bash
kubectl get allowlistsynchronizer speedscale-nettap-sync -o yaml
kubectl get workloadallowlists
```

The list includes `speedscale-nettap-capture-v2` for v2, or `speedscale-nettap-capture` for v1.

If the synchronizer is not Ready, inspect `status.conditions[*].message` and `status.managedAllowlistStatus[*].lastError`.

## 6. Install Speedscale With eBPF

Add the Speedscale Helm repo and [install the operator](./kubernetes-operator.md) with eBPF enabled. For an existing release, follow [Updating Speedscale versions](#updating-speedscale-versions).

```bash
helm repo add speedscale https://speedscale.github.io/operator-helm/
helm repo update

helm upgrade --install speedscale-operator speedscale/speedscale-operator \
  --namespace speedscale --create-namespace \
  --version "${CHART_VERSION}" \
  --set apiKey="${SPEEDSCALE_API_KEY}" \
  --set clusterName="${CLUSTER_NAME}" \
  --set image.registry=gcr.io/speedscale \
  --set ebpf.enabled=true \
  --set ensureMinimumEphemeralStorage=true \
  --set 'sidecar.resources.limits.cpu=500m' \
  --set 'sidecar.resources.limits.memory=512Mi' \
  --set 'sidecar.resources.limits.ephemeral-storage=100Mi' \
  --set 'sidecar.resources.requests.cpu=500m' \
  --set 'sidecar.resources.requests.memory=512Mi' \
  --set 'sidecar.resources.requests.ephemeral-storage=100Mi'
```

Autopilot requires that resource requests and limits match, and that every container declares `ephemeral-storage`. The sidecar values cover replay init containers. `ensureMinimumEphemeralStorage=true` adds a `100Mi` request and limit to the Java Agent init container.

The `ensureMinimumEphemeralStorage` setting requires operator chart `2.5.828` or later.

Chart `2.5.828` does not restart a running operator when this value changes during a Helm upgrade. Restart the operator once so it reads the updated ConfigMap:

```bash
kubectl rollout restart deployment/speedscale-operator -n speedscale
kubectl rollout status deployment/speedscale-operator -n speedscale
```

### Workaround for an existing chart `2.5.828` installation

If a Helm upgrade is difficult, add the setting to the operator override ConfigMap:

```bash
kubectl create configmap speedscale-operator-override \
  --namespace speedscale \
  --from-literal=ENSURE_MINIMUM_EPHEMERAL_STORAGE=true \
  --dry-run=client -o yaml | kubectl apply -f -
```

Restart the operator so it reads the override:

```bash
kubectl rollout restart deployment/speedscale-operator -n speedscale
kubectl rollout status deployment/speedscale-operator -n speedscale
```

The override ConfigMap takes precedence over the Helm ConfigMap. The override remains active after a Helm upgrade.

Verify the install:

```bash
kubectl get pods -n speedscale
kubectl get pods -n speedscale -l app=speedscale-nettap
```

The nettap pod should show `2/2 Running` on each node.

## 7. Configure a Capture Target

Set the namespace and app label for the workload you want to capture, then add it as an eBPF capture target. Set `CHART_VERSION` to the installed chart version shown by `helm list -n speedscale`.

```bash
export APP_NAMESPACE="YOUR_APP_NAMESPACE"
export APP_LABEL="YOUR_APP_LABEL"

helm upgrade speedscale-operator speedscale/speedscale-operator \
  --namespace speedscale --version "${CHART_VERSION}" --reuse-values \
  --set "ebpf.configuration.capture.targets[0].name=${APP_LABEL}" \
  --set "ebpf.configuration.capture.targets[0].namespaceSelector.matchLabels.kubernetes\\.io/metadata\\.name=${APP_NAMESPACE}" \
  --set "ebpf.configuration.capture.targets[0].podSelector.matchLabels.app=${APP_LABEL}"
```

With the version pinned to the installed chart, `--reuse-values` preserves your install values while you change the targets. To change chart versions, use the [upgrade steps](#updating-speedscale-versions). Generate traffic against the workload, then confirm it appears in Speedscale.

To capture more than one workload, put every target in a values file instead of adding `targets[1]` with `--set`. Helm replaces the whole `targets` list when you set one index, which leaves an empty first entry, and nettap stops capturing with `capture target must have a name`.

```yaml title="capture-targets.yaml"
ebpf:
  configuration:
    capture:
      targets:
        - name: orders
          namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: shop
          podSelector:
            matchLabels:
              app: orders
        - name: payments
          namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: shop
          podSelector:
            matchLabels:
              app: payments
```

```bash
helm upgrade speedscale-operator speedscale/speedscale-operator \
  --namespace speedscale --version "${CHART_VERSION}" --reuse-values -f capture-targets.yaml
```

## Updating Speedscale versions

Check the installed chart with `helm list -n speedscale` and the active allowlist with `kubectl get workloadallowlists`. Older clusters may still load v1 from `nettap/workload-allowlist.yaml`. Use the allowlist name and contents to identify its version.

1. If the allowlist in your bucket contains `containerImageDigests`, replace that pinned allowlist with the published v1 before changing the chart. Use the existing Cloud Storage object path if the files have the same WorkloadAllowlist name. Verify the synchronizer has loaded the new content.
2. Choose the exact target chart version. To move from v1 to v2, select `2.5.1577` or later and keep v1 active during the chart upgrade.
3. [Apply your release values](/reference/helm#upgrade-flow) with `-f`. Include your existing Autopilot settings, API key or Secret configuration, and capture targets. If you use multiple values files, pass each with `-f`. Helm 3.14 or later also supports `--reset-then-reuse-values`. When crossing the v2 boundary, omit `--reuse-values` so Helm uses the new chart defaults. Remove any explicit setting that still adds `NET_ADMIN` to the capture container. If you pin `imageTags.nettap`, use `v0.1.112` or later.

```bash
export CHART_VERSION="2.5.1577"  # Set this to your exact target chart version.
helm repo update
helm upgrade speedscale-operator speedscale/speedscale-operator \
  --namespace speedscale --version "${CHART_VERSION}" \
  -f speedscale-values.yaml
kubectl rollout status deployment/speedscale-operator -n speedscale
kubectl rollout status daemonset/speedscale-nettap -n speedscale
```

If you are moving from v1 to v2, wait for the collector rollout to succeed before uploading v2 and pointing the synchronizer at it.

```bash
export ALLOWLIST_FILE="workload-allowlist-v2.yaml"
curl -fsSLO "https://docs.speedscale.com/gke-autopilot/${ALLOWLIST_FILE}"
gcloud storage cp "${ALLOWLIST_FILE}" \
  "gs://${BUCKET_NAME}/nettap/${ALLOWLIST_FILE}"
```

Repeat [Step 5](#5-install-the-allowlistsynchronizer). Confirm `kubectl get workloadallowlists` lists `speedscale-nettap-capture-v2`, check the collector pods, and verify fresh traffic appears in Speedscale.

If the synchronizer does not pick up a changed file, force a sync:

```bash
kubectl annotate allowlistsynchronizer speedscale-nettap-sync \
  force-sync="$(date +%s)" --overwrite
```

To roll back to a chart older than `2.5.1577`, switch the synchronizer to v1 and wait for it to become Ready before rolling back the chart.

## Java Agent notes

For workloads that make outbound HTTPS calls, the Speedscale [Java Agent](../../../reference/languages/java.md) instruments `SSLSocketImpl` and `SSLEngineImpl` to decrypt TLS traffic.

On Autopilot, install chart `2.5.828` or later with `ensureMinimumEphemeralStorage=true` before enabling the Java Agent. This setting makes the operator add a `100Mi` `ephemeral-storage` request and limit to `speedscale-initproxy-java-agent`, which satisfies Warden admission. Without it, Warden rejects the pod because the init container requests `0` ephemeral storage. The setting defaults to `false` so non-Autopilot clusters keep their existing resource behavior. If you enable the setting by upgrading chart `2.5.828`, restart the operator as shown in Step 6.

With the workload already selected as a capture target (Step 7), enable the Java Agent on the Deployment. Set `APP_DEPLOYMENT` to the Deployment resource name. Keep `APP_LABEL` for the pod selector used to verify the rollout.

```bash
export APP_DEPLOYMENT="YOUR_DEPLOYMENT_NAME"
kubectl annotate deployment "${APP_DEPLOYMENT}" -n "${APP_NAMESPACE}" \
  capture.speedscale.com/java-agent=true --overwrite
```

Confirm the init container was admitted with storage:

```bash
kubectl get pods -n "${APP_NAMESPACE}" -l app="${APP_LABEL}" \
  -o jsonpath='{range .items[*].spec.initContainers[*]}{.name}{" "}{.resources.requests.ephemeral-storage}{"\n"}{end}'
```

The output shows `speedscale-initproxy-java-agent 100Mi`.

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Pods rejected by `autopilot-allowlist-synchronizer-limitation` | Google has not enabled customer-owned WorkloadAllowlists on the project | Wait for support approval (Step 1), then retry |
| Cluster create/update fails with `Cluster is not authorized to use custom allowlist paths` | Project eligibility missing, or the org policy has not propagated | Confirm support approval, verify the org policy, wait 15 minutes, retry |
| AllowlistSynchronizer not Ready | Bucket IAM, path mismatch, invalid YAML, or incompatible GKE version | Confirm `container-engine-robot` has `objectViewer` and `bucketViewer`, then inspect synchronizer status |
| Nettap pods rejected by Warden | Resource requests and limits do not match | Reinstall with matching requests and limits |
| Replay init containers rejected by Warden | Missing `ephemeral-storage` values | Reinstall with the `sidecar.resources.*.ephemeral-storage=100Mi` values |
| `speedscale-initproxy-java-agent` rejected with an `ephemeral-storage` minimum such as `10Mi` | The Java Agent storage setting is disabled, the operator has not restarted, or the chart is older than `2.5.828` | Install chart `2.5.828` or later. Set `ensureMinimumEphemeralStorage=true`, or use the override ConfigMap workaround. Restart the operator, then retry the capture update. |
| Nettap pods rejected after you switch to v2 | The chart is older than `2.5.1577`, or it was upgraded with `--reuse-values` and still adds `NET_ADMIN` | Switch back to v1, upgrade the chart without `--reuse-values`, then switch to v2 (see [Updating Speedscale versions](#updating-speedscale-versions)) |
| Nettap pods crash with `exec /usr/local/bin/nettap: operation not permitted` | `imageTags.nettap` pins an image older than `v0.1.112` | Set `imageTags.nettap` to `v0.1.112` or later, or remove it, and upgrade again |
| Nettap pods rejected after a chart upgrade | The bucket holds an older allowlist that pins image digests | Switch to `workload-allowlist-v1.yaml` (see [Updating Speedscale versions](#updating-speedscale-versions)) |
| Forwarder crashes with `FATAL: failed to get filter rule` | `filterRule=none` in the configmap | Patch it: `kubectl patch cm speedscale-forwarder -n speedscale --type merge -p '{"data":{"SPEEDSCALE_FILTER_RULE":"standard"}}'` |

## Sidecar Capture (Dual Proxy Mode)

:::warning Sidecar capture is deprecated for cluster-wide installs
Sidecar capture is deprecated for cluster-wide operator installs and is the capture method for [namespace-scoped installs](/getting-started/installation/install/kubernetes-namespaced). Use the eBPF installation above for new cluster-wide installs on GKE Autopilot. With the cluster-wide operator, follow this section only for an existing sidecar deployment or when you cannot obtain the WorkloadAllowlist required by eBPF.
:::

If you do not want to run the privileged eBPF DaemonSet (or want to avoid the WorkloadAllowlist eligibility request), you can capture per workload with the Speedscale sidecar instead. Autopilot does not allow the sidecar to make the networking changes a transparent proxy needs, so the sidecar must run in `dual` proxy mode, and your application must send its own outbound traffic to the sidecar's forward proxy.

`transparent` proxy mode is **not** supported on Autopilot. See [Proxy Modes](/getting-started/installation/sidecar/proxy-modes.md) for how dual mode works.

### Operator values

Autopilot also blocks the sidecar's smart reverse DNS (it needs `NET_ADMIN`), and it enforces that every container's resource requests equal its limits, including `ephemeral-storage`. Set these operator values when you [install the operator](./kubernetes-operator.md):

```yaml
disableSidecarSmartReverseDNS: true

sidecar:
  resources:
    limits:
      cpu: 500m
      memory: 512Mi
      ephemeral-storage: 100Mi
    requests:
      cpu: 500m
      memory: 512Mi
      ephemeral-storage: 100Mi
```

See the [Helm reference](/reference/helm.md) for `disableSidecarSmartReverseDNS`.

### Workload annotations

Inject the sidecar in dual mode with matching request/limit annotations:

```yaml
sidecar.speedscale.com/inject: "true"
sidecar.speedscale.com/proxy-type: "dual"
sidecar.speedscale.com/proxy-protocol: "tcp:http"
sidecar.speedscale.com/proxy-port: "8080"
sidecar.speedscale.com/cpu-request: 500m
sidecar.speedscale.com/cpu-limit: 500m
sidecar.speedscale.com/memory-request: 1Gi
sidecar.speedscale.com/memory-limit: 1Gi
sidecar.speedscale.com/ephemeral-storage-request: 100Mi
sidecar.speedscale.com/ephemeral-storage-limit: 100Mi
```

### Configure the application

Dual mode does not reconfigure your runtime — the app must route outbound traffic to the sidecar's forward proxy on `127.0.0.1:4140` (unless you changed `proxy-out-port`):

- **Java:** add `-Dhttp.proxyHost`, `-Dhttp.proxyPort`, `-Dhttps.proxyHost`, and `-Dhttps.proxyPort` via `JAVA_TOOL_OPTIONS`. If you enable `tls-out`, add the truststore flags from the [Java reference](/reference/languages/java.md).
- **Runtimes that honor proxy env vars:** set `HTTP_PROXY` and `HTTPS_PROXY` to `http://127.0.0.1:4140`.
- **Clients with custom proxy behavior:** configure the library directly so outbound traffic actually uses the sidecar.

See [TLS Support](/getting-started/installation/sidecar/tls.md) for outbound TLS decryption details.

## Getting Help

If you are experiencing issues with this guide and have further questions, please reach out to us on the [community Slack](https://slack.speedscale.com).
