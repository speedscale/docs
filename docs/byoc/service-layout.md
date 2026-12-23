---
title: One Service per Object
description: Turn on the bucket layout that names the namespace and service in every object key, so proxymock finds services from a bucket listing.
---

# One Service per Object

By default a collector object holds records of several services. A reader must download objects to learn which services had traffic, and that gets slow as the bucket grows. With this layout the collector writes one service per object and names the namespace and service in the key:

```text
byoc/namespace=<namespace>/app=<service>/year=YYYY/month=MM/day=DD/hour=HH/minute=mm/logs_*.gz
```

proxymock then lists every namespace and service, and when each had traffic, from the bucket listing alone. In a Speedscale test with 24 hours of traffic from 12 services on Amazon S3, GCS, and Azure Blob, proxymock v2.5.1677 listed the services in under 4 seconds with this layout and in 3 to 5 minutes without it.

The layout is off by default. It applies to the `fluentbit-s3`, `gcs`, and `azureblob` collector charts. It does not apply to [direct storage](./configure-kubernetes.md#customer-owned-s3-replay-storage) or to the observability backends.

## What you need

| Component | Minimum version | Why |
| --- | --- | --- |
| Speedscale operator chart and Forwarder | `2.5.1677` | The Forwarder sends one OTLP export per namespace and service. |
| `fluentbit-s3` chart | `2.3.0` | The collector writes the new key. |
| `gcs` chart | `1.4.0` | The collector writes the new key. |
| `azureblob` chart | `1.2.0` | The collector writes the new key. |
| proxymock | `v2.5.1677` | The reader lists services from the keys. |

Two settings turn the layout on: `otel_byoc_prefix` on the Forwarder exporter and `byServiceLayout.enabled` on the collector chart. No traffic is lost when only one is on. The collector keeps the older key shape until both are on, so you can change them in separate maintenance windows.

## Upgrade an existing installation

### 1. Upgrade proxymock

Upgrade proxymock on every machine and agent that reads the bucket. v2.5.1677 and later read the `namespace=/app=` layout without a workload list.

```bash
proxymock version
```

### 2. Turn on one export per service in the Forwarder

Add `otel_byoc_prefix: true` to the exporter that sends to the bucket collector, in the values of the `speedscale-operator` chart. Keep the exporter name and endpoint you already use:

```yaml
forwarder:
  exporters:
    byoc_s3:
      otel_endpoint: http://otel-collector.byoc-s3.svc.cluster.local:4317
      filter_rule: standard
      dlp_config_id: standard
      otel_byoc_prefix: true
```

Upgrade the operator with those values. `2.5.1677` is the minimum: if you already run a later version, keep it and change only the values. If you mirror images, mirror the Speedscale images of the new version first.

```bash
helm repo update speedscale
helm upgrade speedscale-operator speedscale/speedscale-operator \
  -n speedscale --version 2.5.1677 -f values.yaml
```

The operator gives the Forwarder its exporters only when the operator starts. An upgrade that changes the operator version restarts it. If you change only the exporter setting, restart the operator yourself:

```bash
kubectl -n speedscale rollout restart deploy/speedscale-operator
```

Check that the exporter has the setting. Use your exporter name in place of `byoc_s3`:

```bash
kubectl -n speedscale get cm speedscale-forwarder \
  -o jsonpath='{.data.EXPORTERS}' | jq .byoc_s3
```

The output must contain `"otel_byoc_prefix": true`. A namespaced installation sets the same key under `namespaced.forwarder.exporters` and needs no restart command.

Set `otel_byoc_prefix` only on exporters that send to a bucket collector. On a Grafana exporter, a service name that exists in two namespaces gives two metric series with the same labels, and the dashboards then show wrong call rates and durations.

### 3. Turn on the layout in the collector chart

Add the value to the values file of the collector release:

```yaml
byServiceLayout:
  enabled: true
```

Upgrade the release with that file. Use your release name and namespace.

```bash
helm repo update speedscale-byoc

# Amazon S3
helm upgrade byoc-s3 speedscale-byoc/fluentbit-s3 -n byoc-s3 \
  --version 2.3.0 -f values-s3.yaml

# Native GCS
helm upgrade byoc-gcs speedscale-byoc/gcs -n byoc-gcs \
  --version 1.4.0 -f values-gcs.yaml

# Azure Blob
helm upgrade byoc-azureblob speedscale-byoc/azureblob -n byoc-azureblob \
  --version 1.2.0 -f values-azureblob.yaml
```

Pass the values you installed with, from a file or with `--set`, and not `--reuse-values`. `--reuse-values` skips the defaults that a newer chart adds, and an upgrade from the first chart versions then fails the chart's schema check. If you have no values file, read the current values with `helm get values <RELEASE> -n <NAMESPACE> -o yaml`.

Before you turn it on, check the collector's memory and outage buffer:

- **Memory.** The collector holds each service's records for up to `byServiceLayout.timeout` (30 seconds by default) before it writes them. Set `resources.limits.memory` to at least 6 x records per second x average record size x the timeout in seconds. For 1,000 records per second of 3.5 KB and 30 seconds that is 630 MB, so use `1Gi`. The default `512Mi` holds about 3 MB of records per second.
- **Outage buffer.** `delivery.queueSize` counts objects, and this layout writes at least one object per active service every 30 seconds. The default of 1,000 covers about 5 minutes of a storage outage for 100 services. Raise it for more services.
- **Delay.** New traffic can take up to 30 seconds to appear in the bucket. A collector crash can lose the records it holds in that window.

Keep the collector image that the chart pins. Each chart README lists every `byServiceLayout` value.

### 4. Verify

Send a request through a captured workload, wait 30 seconds, then list the bucket. New keys contain `namespace=` and `app=`:

```bash
aws s3 ls s3://<BUCKET>/byoc/ --recursive | grep 'namespace=' | tail -3
gcloud storage ls --recursive gs://<BUCKET>/byoc/ | grep 'namespace=' | tail -3
az storage blob list --account-name <ACCOUNT> --container-name <CONTAINER> \
  --prefix byoc/namespace= --num-results 3 --auth-mode login --query '[].name'
```

Then ask proxymock for the services. It reads no object for traffic in the new layout. Objects in the older layout inside the time range are still read, so a range that reaches back before the change takes longer:

```bash
proxymock import s3 --bucket <BUCKET> --prefix byoc/ --from now-1h --list-services
```

Use `import gcs` or `import azureblob` for the other providers. See [find services before you pull](./use-traffic.md#list-services).

## With Argo CD

Step 2 is a change to the values of the `speedscale-operator` Application. Step 3 is a change to the values of the collector chart's Application. To do step 2 in one sync, change the chart version and `otel_byoc_prefix` together, because the new version restarts the operator.

## Notes for each provider

### Amazon S3

- If you used the chart's `layout.enabled` workload list before, turn it off in the same upgrade. The chart refuses to render with both `layout.enabled` and `byServiceLayout.enabled` on. This layout needs no workload list.

- Keys move under `namespace=`. Athena and Glue tables located at `byoc/year=...` get no new data until you point them at the new location.

### Google Cloud Storage

The layout is in the native `gcs` chart. An installation on the legacy `fluentbit-gcs` chart moves to `gcs` first. Install `gcs` under a separate release and leave the old release in place. Change only `forwarder.exporters.byoc_gcs.otel_endpoint` to the new collector and restart the operator as in step 2. Send a request through a captured workload, then check that a new object arrives and that the new collector logs no export error. If none arrives, set the endpoint back to the old collector. Remove the old release after the check passes. The [chart README](https://github.com/speedscale/speedscale-byoc/tree/main/charts/gcs#migration-from-fluentbit-gcs) has the credential differences. Existing objects remain readable.

### Azure Blob

- New blobs start with `byoc/`. Blobs written before the change stay at the container root under `YYYY/MM/DD/`. To read both, leave `--prefix` unset. To read only the new layout, use `--prefix byoc/`.
- Blob names in this layout hold the time to the nanosecond and the record count, so two batches cannot get the same name. In the date layout, two blobs written in the same second can get the same name, and the later one replaces the earlier one.

## What happens to existing objects

Existing objects are not moved or rewritten. proxymock reads both layouts in one pull, so a time range that spans the change returns all records. The older objects keep the older speed: the service list is fast only for traffic written after both settings are on.

| Forwarder `otel_byoc_prefix` | Chart `byServiceLayout.enabled` | Keys written | Services in one object |
| --- | --- | --- | --- |
| on | on | `namespace=<namespace>/app=<service>/` layout | one |
| off, or an older Forwarder | on | older layout | several |
| on | off | older layout | several |
| off | off | older layout | several |

Object times are UTC. Objects in the new layout are gzip-compressed. A record with no namespace or service uses the name `undefined`. Characters other than letters, digits, `-`, `_`, `.`, and `~` are URL-escaped in the key.

## Next step

[Browse the bucket in proxymock web](./use-traffic.md#web) or [pull with the CLI](./use-traffic.md#cli).
