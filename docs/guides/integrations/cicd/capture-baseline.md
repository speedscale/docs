---
title: Refresh snapshots from E2E tests
description: "Turn on eBPF capture for several services in CI, run your end-to-end tests, turn capture off, and create one snapshot per service from exactly that test window."
sidebar_position: 3
---

# Refresh snapshots from E2E tests

Your end-to-end tests already exercise the paths that matter. This pipeline records the traffic they produce and turns it into one snapshot per service, so the [replay jobs](./cicd.md) always test against a current baseline.

The pipeline has five steps:

1. Turn on eBPF capture for each service, and the Java Agent for JVM services.
1. Wait until capture is ready. JVM services restart to load the agent.
1. Run your end-to-end tests.
1. Turn capture off, even when the tests fail.
1. Wait for the traffic to upload, then create and check one snapshot per service.

Each snapshot covers only the time capture was on, so it holds the traffic from this test run and nothing else.

## Prerequisites

- The Speedscale Operator with eBPF capture enabled (`ebpf.enabled: true`). See [Kubernetes capture with eBPF and Java Agent](/guides/capture/kubernetes).
- A CI runner with a kubeconfig for the cluster. It must be able to patch the target Deployments and read the `speedscale-nettap` DaemonSet and the `speedscale-nettap-targets` ConfigMap in the `speedscale` namespace.
- A Speedscale API key for creating snapshots, stored as the `SPEEDSCALE_API_KEY` secret.
- `kubectl`, `jq` and GNU `date` on the runner. GitHub-hosted Ubuntu runners include all three.

The script turns capture on with [`proxymock cluster capture`](/proxymock/guides/cluster#capture), which patches the `capture.speedscale.com/*` annotations on each workload using the runner's kubeconfig. It does not need a Speedscale login.

:::caution GitOps
If Argo CD or Flux manages these workloads, its next sync reverts the annotations, and `proxymock cluster capture inject` refuses to run without `--force`. Run this pipeline in an environment the controller does not reconcile during the test, or keep the capture annotations in the workload's source.
:::

## Configure

| Variable           | Example         | Description                                                                         |
| ------------------ | --------------- | ----------------------------------------------------------------------------------- |
| CLUSTER            | staging         | Cluster name as shown in Speedscale.                                                |
| NAMESPACE          | shop            | Namespace of the services.                                                          |
| SERVICES           | `cart checkout` | Deployments to capture, separated by spaces.                                        |
| JAVA_SERVICES      | `checkout`      | The JVM services from `SERVICES`. These get the Java Agent and restart.             |
| TIMEOUT            | 10m             | Maximum wait for each rollout and each snapshot.                                    |
| CAPTURE_SETTLE     | 15              | Seconds to wait after capture targets appear, before the tests start.               |
| UPLOAD_WAIT        | 120             | Seconds to wait after capture stops, so the last traffic reaches Speedscale.        |
| SPEEDSCALE_API_KEY | (secret)        | API key created at https://app.speedscale.com/tenant.                               |

## The script

Save this as `capture-baseline.sh`. It has three commands: `start`, `stop` and `snapshots`. `start` records the time capture was turned on and `stop` records the time it was turned off, in `.speedscale-capture`. `snapshots` uses that window.

```bash
#!/usr/bin/env bash
# Usage: capture-baseline.sh start|stop|snapshots
set -euo pipefail

: "${CLUSTER:?CLUSTER is required}"
: "${NAMESPACE:?NAMESPACE is required}"
: "${SERVICES:?SERVICES is required}"
JAVA_SERVICES=${JAVA_SERVICES:-}
TIMEOUT=${TIMEOUT:-10m}
UPLOAD_WAIT=${UPLOAD_WAIT:-120}
CAPTURE_SETTLE=${CAPTURE_SETTLE:-15}
STATE_FILE=${STATE_FILE:-.speedscale-capture}

is_java() { [[ " $JAVA_SERVICES " == *" $1 "* ]]; }
utc_now() { date -u '+%Y-%m-%dT%H:%M:%SZ'; }

wait_for_java_agent() {
  local svc=$1 want=$2
  kubectl rollout status "deployment/$svc" -n "$NAMESPACE" --timeout "$TIMEOUT" || return 1
  # After the rollout, every available pod runs this template.
  local has_agent
  has_agent=$(kubectl get deployment "$svc" -n "$NAMESPACE" -o json | jq '
    [.spec.template.spec.containers[].env[]? | select(.name == "JAVA_TOOL_OPTIONS") | .value]
    | any(contains("nettap-agent"))')
  if [[ $has_agent != "$want" ]]; then
    echo "$svc: expected java-agent=$want, pod template has $has_agent" >&2
    return 1
  fi
}

wait_for_capture_target() {
  local svc=$1 deadline=$((SECONDS + 300))
  # The operator adds a target to this ConfigMap and nettap reloads it on change.
  until kubectl get configmap speedscale-nettap-targets -n speedscale \
      -o jsonpath='{.data.config\.yaml}' | grep -qx "  - name: $NAMESPACE/$svc"; do
    if (( SECONDS > deadline )); then
      echo "$svc: no nettap capture target after 300s" >&2
      return 1
    fi
    sleep 5
  done
}

start() {
  kubectl rollout status daemonset/speedscale-nettap -n speedscale --timeout "$TIMEOUT"
  utc_now > "$STATE_FILE"
  for svc in $SERVICES; do
    args=(--namespace "$NAMESPACE" --workload "$svc" -o json)
    if is_java "$svc"; then
      args+=(--java-agent)
    fi
    proxymock cluster capture inject "${args[@]}"
  done
  for svc in $SERVICES; do
    wait_for_capture_target "$svc"
  done
  for svc in $JAVA_SERVICES; do
    wait_for_java_agent "$svc" true
  done
  sleep "$CAPTURE_SETTLE"
}

stop() {
  # Clean up every service, then fail if any step failed so no snapshot is taken.
  local failed=0
  for svc in $SERVICES; do
    proxymock cluster capture uninject --namespace "$NAMESPACE" --workload "$svc" -o json || failed=1
  done
  utc_now >> "$STATE_FILE"
  for svc in $JAVA_SERVICES; do
    wait_for_java_agent "$svc" false || failed=1
  done
  return "$failed"
}

snapshots() {
  local start_utc end_utc
  start_utc=$(sed -n 1p "$STATE_FILE")
  end_utc=$(sed -n 2p "$STATE_FILE")

  echo "waiting ${UPLOAD_WAIT}s for captured traffic to upload"
  sleep "$UPLOAD_WAIT"

  # Snapshots need a window of at least one minute. Capture is off after
  # end_utc, so extending the end adds no traffic.
  local min_end
  min_end=$(date -u -d "$start_utc + 1 minute" '+%Y-%m-%dT%H:%M:%SZ')
  if [[ $end_utc < $min_end ]]; then
    end_utc=$min_end
  fi

  : > snapshots.env
  for svc in $SERVICES; do
    filter="(service IS \"$svc\") AND (cluster IS \"$CLUSTER\") AND (namespace IS \"$NAMESPACE\") AND (timerange IS \"$start_utc\" \"$end_utc\")"
    snapshot_id=$(speedctl create snapshot \
      --name "$svc-e2e-$(date -u '+%Y%m%dT%H%M%SZ')" \
      --service "$svc" --start "${start_utc%Z}" --end "${end_utc%Z}" \
      --filter "$filter" -o json | jq -er '.snapshot.id | select(length > 0)')
    speedctl wait snapshot "$snapshot_id" --timeout "$TIMEOUT" -o json >/dev/null
    speedctl get snapshot "$snapshot_id" | jq -e \
      '.status == "Complete" and ((.recordsProcessed | tonumber) > 0)' >/dev/null || {
      echo "$svc: snapshot $snapshot_id is empty or incomplete" >&2
      exit 1
    }
    echo "$svc $snapshot_id"
    echo "SNAPSHOT_ID_$(tr 'a-z-' 'A-Z_' <<< "$svc")=$snapshot_id" >> snapshots.env
  done
}

"${1:?usage: $0 start|stop|snapshots}"
```

What each step checks:

- **`start`** waits for the eBPF collector to be ready on every node, then turns capture on. It waits until the operator has added each service as a capture target for the collector, then waits `CAPTURE_SETTLE` seconds for the collector to load it. eBPF attaches to running pods, so services without the Java Agent do not restart. For each JVM service, `--java-agent` starts a rollout, and the script waits until the new pods are available and their template loads the agent.
- **`stop`** turns capture off for every service, even if one call fails, then exits with an error if any call failed so no snapshots are taken. For JVM services this removes the agent and starts a second rollout. The script waits for it so the next pipeline step sees a stable service.
- **`snapshots`** creates one snapshot per service for the capture window, waits for processing, and fails if a snapshot is incomplete or has no traffic. It writes each ID to `snapshots.env`, for example `SNAPSHOT_ID_CHECKOUT`.

Capture is on only between `start` and `stop`, so other traffic to these services during that window lands in the snapshot too. Run the pipeline in an environment where the end-to-end tests are the only traffic, or add filters to the snapshot.

A Java service needs a readiness probe so that `kubectl rollout status` waits until it serves requests. Without one, the first test requests can fail while the JVM starts. The script handles Deployments only. For other workload types, see [Kubernetes capture](/guides/capture/kubernetes#add-the-java-agent-for-jvm-workloads).

## The pipeline

This GitHub Actions job runs the steps in order. The `stop` step runs even when the tests fail, so capture never stays on.

```yaml
name: Refresh Speedscale snapshots
on:
  workflow_dispatch:
  schedule:
    - cron: "0 6 * * 1"

env:
  CLUSTER: staging
  NAMESPACE: shop
  SERVICES: cart checkout
  JAVA_SERVICES: checkout
  SPEEDSCALE_API_KEY: ${{ secrets.SPEEDSCALE_API_KEY }}

jobs:
  capture:
    runs-on: ubuntu-latest
    outputs:
      cart: ${{ steps.snapshots.outputs.SNAPSHOT_ID_CART }}
      checkout: ${{ steps.snapshots.outputs.SNAPSHOT_ID_CHECKOUT }}
    steps:
      - uses: actions/checkout@v4

      # Configure the kubeconfig for your cluster here.

      - name: Install Speedscale CLIs
        run: |
          sh -c "$(curl -Lfs https://downloads.speedscale.com/speedctl/install)"
          sh -c "$(curl -Lfs https://downloads.speedscale.com/proxymock/install-proxymock)"
          echo "$HOME/.speedscale" >> "$GITHUB_PATH"

      - name: Turn capture on
        run: bash capture-baseline.sh start

      - name: Run end-to-end tests
        run: npx playwright test
        env:
          BASE_URL: https://shop.staging.example.com

      - name: Turn capture off
        if: always()
        run: bash capture-baseline.sh stop

      - name: Create snapshots
        id: snapshots
        run: |
          bash capture-baseline.sh snapshots
          cat snapshots.env >> "$GITHUB_OUTPUT"
```

Replace the test step with your own suite. It must send its requests to the services in `SERVICES`, through the same routes users take, so the snapshots record real calls between services.

Pass a snapshot ID to a replay job as `SNAPSHOT_ID`, for example `needs.capture.outputs.checkout`. See [CI/CD](./cicd.md#the-environment).

## Troubleshooting

| Symptom                                       | Check                                                                                                                                                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start` fails at the `speedscale-nettap` wait | The eBPF collector is not ready on every node. See [verify capture](/guides/capture/kubernetes#verify-capture).                                              |
| `inject` refuses with a GitOps warning        | Argo CD or Flux owns the workload. See the GitOps note above.                                                                                               |
| A snapshot is empty                           | Check that the tests reached that service, that the service name matches Speedscale, and that `UPLOAD_WAIT` is long enough for your traffic volume.         |
| A JVM service has no outbound traffic         | Check the [Java Agent support matrix](/reference/java/agent) for the client library and TLS provider.                                                      |
