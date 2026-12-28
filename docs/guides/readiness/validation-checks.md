---
title: Build, test and dependency checks
description: Combine build, test, static analysis and Trivy results with a replay in Speedscale Cloud or proxymock. Find affected packages and available fixes.
---

# Add validation checks to a readiness report

A replay can meet its traffic goals while a build has a critical dependency finding. Open **Readiness** on the report and select **Dependencies** to see the scan outcome. Expand **Open findings** for the advisory ID, package, installed version, severity and available fix version. A fix version tells you what the scanner recommends. The finding stays open until a new scan confirms the change.

| Family | Input | Default release policy |
| --- | --- | --- |
| Build | Build command outcomes | Blocks below B |
| Tests | Counts of passed, failed and skipped tests | Blocks below B |
| Static analysis | Results from checks such as a linter | Advises below B |
| Dependencies | Package vulnerabilities from Trivy or another dependency scanner | Blocks below C |

The [test config](./test-config-settings.md) controls which families block a release. Enabling a family in the test config sets the grading policy. You also need to supply evidence for the family.

## Run Trivy with proxymock

Install Trivy on the same machine as proxymock and make the `trivy` executable available on your path. Run from the directory that contains your project's dependency files. Replace the recording directory, address and test config with your own values.

```shell
proxymock replay \
  --in ./proxymock/recorded-example \
  --test-against http://localhost:8080 \
  --test-config regression \
  --trivy-fs .
```

The CLI runs the dependency check when it evaluates the replay's test config. It saves the normalized result in `trivy-checks.json` in the replay output directory. The replay verdict includes the combined grade. The built-in `regression` config treats readiness as advisory. A replay can exit successfully with a **Not ready** verdict. To make the dependency grade affect the exit code, set **Dependencies** to block below your chosen grade in a [test config](./test-config-settings.md) and pass that config to the command.

To rescore a saved replay, point the score command at its results directory. Use one scan target per invocation. A filesystem scan inspects dependency files in a directory. An image scan examines packages in a container image. Pin the image by digest when you need an exact build match.

```shell
proxymock replay score ./results/replay --trivy-fs . -o json
proxymock replay score ./results/replay --trivy-image my-app:1.2.3 -o json
```

The score command returns the combined grade in `readiness` and the normalized check document in `trivy`. It leaves the original report and any `--baseline` unchanged. To reuse the original scan without running Trivy again, pass `--checks ./results/replay/trivy-checks.json` instead of a scan flag.

To run the scanner offline, preload the Trivy vulnerability database and any required Java database, then add `--trivy-offline`. This flag only controls Trivy. The usual proxymock sign-in requirements still apply. For an offline image scan, load the image into the local Docker or Podman runtime first. With online scans, Trivy can contact its database and image registries. The scanner inspects packages without replaying requests.

## Image scans in Speedscale Cloud

Speedscale Cloud scans the primary application image by default on eligible Kubernetes replays, including scheduled replays. Deploy a gateway that supports readiness checks before upgrading the operator. Local-source replays, debug sessions, responder-only runs and air-gapped installations skip the scan. The local proxymock CLI still requires a scan flag.

The operator uses [Aqua Security's official Trivy image](https://www.trivy.dev/docs/latest/getting-started/installation/) from `ghcr.io/aquasecurity/trivy`. It pins the multi-platform digest for version 0.77.0. The scanner downloads its vulnerability database separately. By default, Trivy tries `mirror.gcr.io/aquasec/trivy-db:2` and then `ghcr.io/aquasecurity/trivy-db:2`. Java packages can also require the Java database.

To disable scans, set `SPEEDSCALE_TRIVY_IMAGE` to `off` on the operator. With a standard Helm installation, set the desired keys in the `speedscale-operator-override` ConfigMap in the operator namespace and restart the operator. Leave the image setting empty to restore the default.

| Variable | Value |
| --- | --- |
| `SPEEDSCALE_TRIVY_IMAGE` | Set to `off` to skip scans or supply a trusted Trivy image pinned as `registry/repository@sha256:<digest>`. |
| `SPEEDSCALE_TRIVY_REGISTRY_SECRET` | Optional name of a read-only registry pull secret of type `kubernetes.io/dockerconfigjson` in each replay namespace. |
| `SPEEDSCALE_TRIVY_DB` | Optional digest-pinned OCI vulnerability database mirror. Update its digest and restart the operator when you refresh the database. |

The operator needs permission to get and create Jobs, list pods and read pod logs in the replay namespace. The operator's Speedscale credential must be able to submit report checks. The scanner needs network access to the relevant registry and database. Use credentials scoped to the repositories you intend to scan.

When the workload is ready, the operator starts a separate Kubernetes Job for the primary application image recorded on the report. It uses the registry digest from the workload, so a moving tag cannot switch the target. The scanner runs with resource limits, a six-minute Job deadline and no mounted Kubernetes service account token. Targets without a workload image, such as a custom URL, have no image to scan.

The Job runs alongside the replay. A short replay can finish first. Check the report for a completed **Trivy image** row before relying on its dependency grade. The operator sends the normalized results to the gateway. The application image and registry credentials stay in the cluster. With a pinned database, the operator can reuse completed results for the same namespace and image digest for up to 15 minutes. Restarting the operator clears that cache.

## Schedule a nightly readiness report

1. In [Schedules](../../concepts/schedules.md), choose a daily interval or enter `0 2 * * *` for 02:00. Select a time zone. The default is UTC.
2. Add a snapshot task for the past day of captured traffic or select an existing snapshot for the replay.
3. Add a replay task for the target workload and select the test config with your readiness policy. The operator scans the replay image automatically.
4. Select **Run now** and check the report for the **Trivy image** result under **Dependencies**. For a private application image, verify that the scanner can pull it with the configured registry credentials.

A completed replay can still have a **Not ready** verdict. A schedule's **On failure** notification covers a replay that could not run, missed its goals or had a failed browser journey, not the readiness verdict. For an automated release decision, wait for the scan result on that report and then read the updated verdict. Treat a missing result as incomplete if your policy requires scanning.

## Interpret the grade

The worst open severity determines the Dependencies letter. A completed scan with no findings earns A. Low earns B, medium C, high D and critical F. The scanner includes findings that have no published fix. The grader counts the same advisory, package and installed version once across checks.

If even one finding has `UNKNOWN` severity, the report marks the entire scan as **Could not run** and assigns F. The readiness scale has no grade for an unrated finding. Run Trivy directly on the same target to see the full list of findings. Check the database version and rerun the readiness check after the rating becomes available.

- **No check supplied** means the family has no measurement. It can appear as n/a or be absent from an older report.
- **Could not run** means a submitted scan failed or returned incomplete evidence. The grader assigns F. Check the scanner installation, registry permissions, database and whether Trivy identified any supported package inventory.
- **Open findings** means the scan completed and found affected packages. Use the reported fix version when available, rebuild, and scan the new artifact.

The [Security family](./security.md) measures behavior in replayed traffic. Dependencies measures packages in the scanned artifact. A passing result in one family says nothing about the other.

## Include results from CI

Save the following example as `checks.json`. Replace the example counts and outcomes with measurements from the same build. A tests check can set `coverage` to `does-not-cover` if it only tests supporting tools.

```json
{
  "checks": [
    {"kind": "build", "name": "Compile", "outcome": "pass"},
    {"kind": "tests", "name": "API tests", "outcome": "pass", "passed": 42, "failed": 0, "skipped": 1},
    {"kind": "static-analysis", "name": "Lint", "outcome": "pass"}
  ]
}
```

```shell
proxymock replay score ./results/replay --checks checks.json --trivy-fs . -o json
```

With no replay argument and no discoverable replay in the workspace, `proxymock replay score --checks checks.json -o json` grades just the supplied checks. The report shows which kinds of validation ran. A checks-only result cannot establish how the application handled replayed requests.

A Cloud CI integration submits the complete checks document through `SubmitReadinessChecks` with the report ID, matching build tag, unique source run ID and expected revision. The first revision is zero. Each new submission replaces the set, so preserve existing checks, including the image scan. If another producer updated the report, reload the current checks and revision before retrying. The gateway can hold early results until analysis completes or regrade a completed report from its stored measurements.
