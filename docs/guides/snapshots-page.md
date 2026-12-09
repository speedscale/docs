---
sidebar_position: 5
title: The Snapshots Page
description: "Read the Speedscale snapshots page: a summary of recent captures, a timeline of when traffic was captured per service, and snapshots grouped into the series a schedule or script produced."
---

import SnapshotsPageImage from './snapshots-page.jpg';

# The Snapshots Page

The [snapshots page](https://app.speedscale.com/snapshots) shows what traffic
was captured recently, which captures were replayed, and which need a look.
It covers the last 24 hours, 7 days or 30 days; pick the range above the
timeline. The default is 7 days.

![The snapshots page with its summary, capture timeline and grouped list](./snapshots-page.jpg)

<a href={SnapshotsPageImage}>Open screenshot full size</a>

## Summary

The sentence under the title counts the snapshots in the range and the
services they came from, then the ones that need attention: snapshots whose
last replay failed or whose capture errored, snapshots still recording, and
completed snapshots that were never replayed. Click a count to show only those
snapshots in the list.

## Capture timeline

Each service has a lane, busiest first, with one mark per snapshot. A mark is
as wide as the snapshot's capture window, and a snapshot still recording runs
up to now. A snapshot of several services has a mark in each of their lanes.

The colour of a mark is its last replay:

- green, the last replay passed;
- orange, the last replay failed or the capture errored;
- grey, not replayed yet;
- blue, still recording.

Hover over or focus a mark to see the snapshot's name, window, request count
and last replay. Click a mark to open the snapshot. Click a service name to
show only that service's snapshots in the list, and click it again to clear
the filter. A dotted line in a lane marks captures a schedule missed, as
described below.

The timeline shows eight services at first; **Show N more services** lists the
rest.

## Grouped by series

By default the list groups snapshots into series: snapshots of the same
services whose names differ only by a counter, date, timestamp or ID suffix.
For example, `nightly-checkout-041` and `nightly-checkout-042` are one series
named `nightly-checkout`. A snapshot with no siblings in the range is a row of
its own.

A series row shows:

- its services and, when its captures are evenly spaced, its cadence:
  hourly, daily or weekly;
- **Missed N runs** when a scheduled capture did not happen, and
  **No capture since** when the next one is more than a full interval late.
  A pause of many intervals, such as a schedule switched off for a few days,
  is not counted as missed runs;
- a strip of its recent captures, oldest on the left, each bar as tall as
  the capture's request count and coloured like the timeline;
- the latest snapshot's request count and capture window;
- the newest replay of any snapshot in the series, passing over canceled
  ones when there is another, and how many of its snapshots were replayed;
- when the latest snapshot was taken, and **Replay** and **Tune** for it.

Click a series row to expand it into its snapshots, newest first. Click a
snapshot row to open the snapshot. A status tag appears only when a snapshot
is not complete: **Recording** or **Capture errored**.

Above the list, the chips filter it to **Needs attention**, **Not replayed**,
**Locked** or **Recording**, each with its count. The search box matches
snapshot names, IDs, services and tags.

## Every snapshot

**Every snapshot** switches to the full list of snapshots, paged from the
server and not limited to the time range, with filters for services, tags and
status. Use it to find an older snapshot or to delete snapshots.

When a range holds more than 1,500 snapshots, the summary, timeline and
grouped list cover the 1,500 most recent ones and the summary says so.
**Every snapshot** still lists them all.
