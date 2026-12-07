---
sidebar_position: 4
title: Understanding DLP Recommendations
description: Review the transform chains Speedscale proposes for sensitive data in a snapshot, and turn the ones you accept into DLP rules.
---

import PrepareSuggestionImage from '../transformation/recommendations/prepare-merged-row.png';

# Understanding DLP Recommendations

When Speedscale analyzes a snapshot, it proposes transform chains for the sensitive data it finds. These DLP recommendations appear in the snapshot's **Prepare** tab next to other suggestions. Each one names the location it found, the kind of data, and the chain that would mask or replace it.

## Two Kinds of Recommendation

| Kind | Appears when | Proposes |
|------|--------------|----------|
| **Redaction** | The snapshot holds real sensitive values, usually from a test environment. | A chain that replaces the value with a `REDACTED-` token. Added to a DLP rule, it masks the field in captured traffic. |
| **Test data** | The snapshot holds `REDACTED-` tokens, usually from production after masking. | A chain that replaces each token with a realistic generated value of the same kind, so replays send plausible data. See [Generating Test Data](./test-data-generation.md). |

## Viewing Recommendations

Open the snapshot's **Prepare** tab and select a DLP suggestion under **To review**. The middle pane shows its proposed transform chain and the value each step produces on a recorded request. The right pane lists matching requests; select several to check the scope of the change.

<div className="docs-diagram-scroll" style={{'--docs-diagram-width': '1200px'}} tabIndex={0} role="region" aria-label="DLP suggestion and matching requests">

![A DLP suggestion in Prepare, showing the proposed redaction chain and the requests it matches](../transformation/recommendations/prepare-merged-row.png)

</div>

<a href={PrepareSuggestionImage}>Open screenshot full size</a>

Use **Open all in Traffic** to inspect every matching request. The [recommendation review guide](../transformation/recommendations.md) explains the shared queue, previews and keyboard shortcuts.

## What a Suggested Chain Contains

A suggested chain has the same parts as any [transform chain](../../concepts/transforms.md):

- **Filters** that limit which RRPairs it runs on, such as one host or endpoint.
- **An extractor** that selects where the value lives, such as a request header, a query parameter, or the request or response body.
- **Transforms** that narrow to the field, for example a **JSON Path** step inside a body, and then replace the value.

Check the filters before you accept: a chain scoped too widely can change traffic you meant to keep, and one scoped too narrowly misses the same field on other endpoints. When the same field name appears on many endpoints, consider [masking it by name](./creating-rules.md#masking-fields-by-name) instead of accepting one chain per location.

## Managing DLP Recommendations

**Accept** stages a suggestion's chains under **In this snapshot** and moves the suggestion to **Applied**, where **Undo** takes its chains out again. **Ignore** moves it to **Ignored**, and **Skip** leaves it undecided. Select **Save and reanalyze** to save staged edits, or **Discard** to drop them. Review the chain's filters and several matching requests before saving.

By default, accepting a suggestion changes only the snapshot's transforms. To mask the field when traffic is captured as well, accept it as a key in a DLP rule, as described in the next section.

## Transforms or DLP Rules

A redaction can live in two places, and they act at different times:

| | Snapshot transform | Key in a DLP rule |
|---|---|---|
| **Acts** | When this snapshot is replayed | When a forwarder captures traffic |
| **Covers** | This snapshot only | Every snapshot captured from then on, by forwarders that use the rule |
| **Stored traffic** | Keeps the real value; the transform replaces it at replay time | Never holds the value, for traffic captured after the change |
| **Matches** | The one location in the chain, such as `Payments.0.CardNumber` | The key name wherever it appears: JSON and form bodies, query parameters, headers and gRPC fields |

Use a transform when only this snapshot's replays need the value hidden. Use a rule key when the value must not be stored at all, or when the same field name shows up on many endpoints.

### Accepting a Suggestion as a Rule Key

A redaction suggestion for a named field, a JSON body field or a header, shows an **Apply as** choice above **Accept**:

1. Select **Mask key in DLP rule**. Prepare remembers this choice for the next suggestion.
2. Check the **Key**. It is the last field name in the path, for example `CardNumber` for `Payments.0.CardNumber`. A warning appears if the key still contains a path or is a generic name such as `id`, which would mask far more than intended.
3. Check the **DLP rule**. It defaults to the rule the capturing forwarder used, then the last rule you picked. A protected rule cannot change, so Prepare asks for a name and saves the key to a copy of it.
4. The text under the fields says how many other places in this snapshot have the same key, and how many forwarders use the rule as their baseline. Saving the rule restarts those forwarders; a group rule restarts every connected forwarder.
5. Leave **Also mask it in this snapshot's replays** selected to add the transform too. This snapshot was captured before the rule changed, so it still holds the real values, and the transform is what hides them in its replays.
6. Select **Accept**, then **Save and reanalyze**. The save bar lists the keys that will be added to each rule and the forwarders it restarts.

The suggestion moves to **Applied** with **Key in** and the rule name. **Accept all as…** accepts every suggestion in **To review** either as transforms or, where a suggestion has a named field, as rule keys.

**Undo** on an applied suggestion takes the key out of the rule again when you save, but only if accepting it put the key there. A key that was already in the rule stays. If someone removes the key from the rule later, the suggestion returns to **To review**.

Suggestions without one field name, such as a whole-body JSON scan or a gRPC field, do not show **Apply as**. Accept them as transforms, then add fields to a rule by name in [Creating DLP Rules](./creating-rules.md#masking-fields-by-name).

### From an Existing Transform

To put the key of a saved redaction transform in a rule, including one you made with the pencil in **Traffic**, open the transform's menu in Prepare and select **Mask key in DLP rule…**. Pick the key and rule, then select **Add key**. The rule is saved straight away and the transform stays as it is. **Add to DLP rule** on the same menu copies the whole chain into a rule instead of only its key.

### Redacting What the Snapshot Already Holds

A rule change does not touch traffic that is already stored. To get a copy of this snapshot with the rule applied to its stored traffic, select **Redact** in the snapshot's actions menu and pick the rule. After a save that added keys, Prepare also offers **Create a redacted copy with** the rule. Either way the result is a new snapshot; the original is unchanged.

After a rule changes, [apply it to forwarders](./applying-rules.md) that do not use it yet.

To revisit a dismissed item, open **Ignored** in Prepare. For the complete review workflow, see [Working through recommendations](../transformation/recommendations.md#working-through-recommendations-in-the-prepare-tab).

## Next Steps

- [Creating DLP Rules](./creating-rules.md): combine accepted chains and field names into a rule.
- [Applying Rules to Production](./applying-rules.md): point a forwarder at the rule.
