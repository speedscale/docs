---
sidebar_position: 12
title: speedctl DLP CLI reference
description: "List, pull, push and apply Speedscale Cloud DLP rules with speedctl. For local redaction testing with proxymock, see the proxymock DLP guide."
---

# speedctl DLP CLI reference

These commands manage platform DLP rules with speedctl. To test or apply redaction rules against local recordings, see [proxymock local DLP rules](/proxymock/guides/local-rules/). For help choosing a CLI, see [Command-line tools](/getting-started/command-line-tools/).

:::note Administrator Access Required
Only administrators can modify DLP rules. You must have the appropriate permissions to push rules and to turn DLP on or off for a cluster.
:::

## List and Read Rules

```bash
speedctl get dlp-configs          # list every DLP rule
speedctl get dlp-config <rule-id> # print one rule as JSON
```

## Pulling DLP Rules

Use `speedctl pull dlp` to download a DLP rule from Speedscale to your local machine.

```bash
speedctl pull dlp <rule-id>
```

By default, the rule is downloaded to `~/.speedscale/data/dlp/<rule-id>.json`.

| Flag | Meaning |
|------|---------|
| `--clone`, `-l` | Save the rule under a new id, `<rule-id>_copy`, and print it. Use this to start from a rule managed by Speedscale, which cannot be pushed back under its own id. |

### Example

```bash
speedctl pull dlp prod-payment-data-redaction
speedctl pull dlp standard --clone # creates standard_copy
```

After pulling, you can edit the rule file locally. The file contains the DLP configuration, including the field names to mask (`redactlist`) and the transform chains with their filters and extractors.

## Pushing DLP Rules

Use `speedctl push dlp` to upload a modified DLP rule from your local machine back to Speedscale.

```bash
speedctl push dlp <rule-id>
```

If a rule with that id already exists, speedctl asks before overwriting it.

| Flag | Meaning |
|------|---------|
| `--force` | Overwrite an existing rule without asking. |

A rule with `"protected": true` is managed by Speedscale and cannot be pushed. Pull it with `--clone` and push the copy.

To upload a rule file from any path, use `speedctl put dlp-config <file>`.

### Example

```bash
speedctl push dlp prod-payment-data-redaction
```

Saving a rule restarts the forwarders that use it, so they load the new version. Saving a group rule restarts every connected forwarder. Capture pauses briefly during the restart. See [Applying Rules to Production](./applying-rules.md#select-the-rule-for-a-forwarder).

## Turning DLP On for a Cluster

```bash
speedctl infra dlp enable --cluster <cluster> --dlp-config <rule-id>
speedctl infra dlp disable --cluster <cluster>
```

`enable` sets the forwarder's baseline rule and turns masking on. `disable` turns masking off, so captured traffic is sent unredacted. Both restart the forwarder. Use `--inspector-id` instead of `--cluster` to name the cluster by its inspector. With neither flag, speedctl prompts you to pick a cluster, and `enable` also prompts for a rule.

## Other DLP Commands

| Command | Use |
|---------|-----|
| `speedctl get audit dlp <rule-id>` | Show who changed a rule, and when. |
| `speedctl extract dlp-redacted <snapshot-id>` | Write every `REDACTED-` value in a snapshot to a CSV, for [generating test data](./test-data-generation.md). |

## Typical Workflow

1. **Pull** the rule from Speedscale: `speedctl pull dlp my-dlp-rule`
2. **Edit** the rule file locally (e.g., `~/.speedscale/data/dlp/my-dlp-rule.json`)
3. **Push** the updated rule back: `speedctl push dlp my-dlp-rule`
4. **Apply** the rule to a cluster if it is not applied yet: `speedctl infra dlp enable --cluster my-cluster --dlp-config my-dlp-rule`

## Next Steps

- [Creating DLP Rules](./creating-rules.md) - Create and configure DLP rules

## Related Documentation

- [Creating DLP Rules](./creating-rules.md) - Rule creation guide
- [Applying Rules to Production](./applying-rules.md) - Production deployment
