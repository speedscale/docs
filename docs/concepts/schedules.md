---
description: "Create and manage schedules in Speedscale to automate actions like snapshots and replays, enhancing your API testing and traffic replay processes."
sidebar_position: 10
---

# Schedules

Schedules provide a way to run Speedscale actions on a regular basis.  Actions like
creating a fresh snapshot from a running service or running a replay.  Running
replays on a schedule enables regular testing when running Speedscale inside
CI/CD is not feasible.

![The Schedules list, with each schedule's status, service, tasks, schedule, next run and last run](schedules-list.png)

## Cron Expressions

Speedscale schedules use a [cron expression](https://en.wikipedia.org/wiki/Cron) to define when the actions should run, but there are several predefined intervals to get up and running right away. Click **Create schedule** and choose an **Interval**, or select **Custom** and enter a **Cron expression**.

![The Interval options on the new schedule page with Custom selected and a cron expression for 15:00 on weekdays](./scheduler-interval.png)

The cron expression here, `0 15 * * 1-5`, defines a schedule which will run every weekday at 15:00, Monday through Friday. Schedules run in UTC unless you set a **Time Zone**.

Visit [crontab.guru](https://crontab.guru/) for help creating and
understanding cron expressions.

## Run a schedule now

Open a saved schedule and click **Run now** to start it immediately, outside its cron schedule. Run now uses the saved schedule, so save any edits first. Maintainers and admins can run a schedule.

**Run history**, below the schedule form, lists the 25 most recent runs with their start and finish times. Click a run to see the events of each of its actions. A run with no finish time shows as **Not finished**: it is still running, or it stopped without reporting an end.

## Actions

There are several actions to choose from which can be re-ordered as necessary.

### Snapshot

Creates a fresh snapshot from a service running in your cluster. The service
must have recorded traffic during the window specified or the snapshot will fail.

### Replay

Runs a replay, generating a report, from an existing snapshot. The replay may
use an existing snapshot, or one created from a previous action.

The action succeeds when the replay meets its goals and, if it ran [browser journeys](/guides/browser-journeys/run-in-cluster#on-a-schedule), every journey passed. A replay that misses its goals or has a failed journey is recorded as a failure, which **Run history** and an **On failure** notification both show. The actions after it still run, so a later action can turn capture off or start another replay.

A replay that could not run, or was canceled, stops the schedule unless **Continue on failure** is on.

### Sidecar

:::warning Legacy capture action
The Sidecar action applies only to existing sidecar deployments. New Kubernetes installations should use [eBPF capture](/reference/ebpf-traffic-collection) and control recording windows through capture targets or the `capture.speedscale.com/enabled` annotation.
:::

Ensures the Speedscale sidecar exists, or does not exist, on a workload running
in your cluster.  A workload must have the sidecar attached to capture traffic.
This action is useful for ensuring a workload is capturing traffic, or turning
capture on and off to capture for a schedule without capturing traffic
continuously.

:::info
The sidecar action asynchronously sends a command to add the sidecar to a
workload but does not wait for it to complete.  Traffic will also take up to 2
minutes to be visible in the Speedscale cloud after capture so it may be
necessary to use a Wait action after the sidecar action to achieve consistent
results.
:::

### Wait

Waits before advancing to the next action. This is useful for waiting for
traffic after ensuring a sidecar exists on a workload, or when some out of band
work is performed in between actions.

### Notify

Sends a notification when the action is reached during execution. Place this
action anywhere in the sequence, for example at the end to report the overall
outcome, or immediately after a replay to alert on test failures.

A Notify action still runs when an earlier action stops the schedule, or when the schedule runs out of time. The other remaining actions are skipped.

#### Trigger conditions

| Trigger | When it fires |
|---------|---------------|
| **Always** (default) | Every time the action is reached, regardless of prior results |
| **On failure** | Only when at least one earlier action failed, including a replay that missed its goals or had a failed browser journey |
| **On success** | Only when all earlier actions completed without error |

#### Channels

**Webhook** sends an HTTP POST to a URL you provide. By default the request
body is a structured JSON object:

```json
{
  "job_id": "my-job",
  "job_description": "Nightly regression",
  "execution_id": "3f7a...",
  "start_time": "2024-05-01T15:00:00Z",
  "status": "failure",
  "failed_tasks": [
    {
      "index": 1,
      "message": "Error: the replay missed its goals: browserJourneyPassPct >= 100; 1 browser journey failed: shopper checks out (checkout.spec.ts:12)"
    }
  ],
  "failed_journeys": [
    {
      "report_id": "def456",
      "title": "shopper checks out",
      "file": "checkout.spec.ts",
      "line": 12,
      "failed_step": "Expect \"toBeVisible\" getByRole('button', { name: 'Checkout' })",
      "error": "Error: expect(locator).toBeVisible() failed"
    }
  ],
  "snapshot_id": "abc123",
  "report_id": "def456",
  "schedule_url": "https://app.speedscale.com/schedules/my-job",
  "report_url": "https://app.speedscale.com/reports/def456"
}
```

`failed_journeys` lists every browser journey that failed, and is left out when none did. A message names the first 10.

To pass additional headers (for example, an authorization token) use the
**Headers** field when configuring the action.

#### Message template

Some services, including Slack, require a specific JSON shape and will reject
the default payload. Set the **Message template** field to a
[Go template](https://pkg.go.dev/text/template) string; when present the
request body becomes `{"text": "<rendered>"}` instead.

Available template variables:

| Variable | Description |
|----------|-------------|
| `{{.JobID}}` | Schedule ID |
| `{{.JobDescription}}` | Schedule description |
| `{{.ExecutionID}}` | Unique ID for this run |
| `{{.StartTime}}` | Execution start time (UTC) |
| `{{.Status}}` | `success` or `failure` |
| `{{.FailedTasks}}` | Slice of failed actions; each has `.Index` and `.Message` |
| `{{.FailedJourneys}}` | Slice of failed browser journeys; each has `.Title`, `.File`, `.Line`, `.FailedStep`, `.Error` and `.ReportID` |
| `{{.SnapshotID}}` | ID of the most recent snapshot created in this run |
| `{{.ReportID}}` | ID of the most recent replay report created in this run |
| `{{.ScheduleURL}}` | Link to this schedule in the Speedscale dashboard |
| `{{.ReportURL}}` | Link to the most recent replay report in the dashboard |

#### Slack

1. [Create a Slack incoming webhook](https://api.slack.com/messaging/webhooks)
   for the channel you want to post to and copy the webhook URL.
2. Paste the URL into the **URL** field.
3. Set **Message template** to a string such as:

   ```
   *{{.JobID}}* finished with status *{{.Status}}*{{range .FailedTasks}}
   {{.Message}}{{end}}
   Started: {{.StartTime}}
   Schedule: {{.ScheduleURL}}{{if .ReportURL}}
   Report: {{.ReportURL}}{{end}}
   ```

   The dashboard's **Use Slack default** button pre-fills this template for you. A failed action's message says why it failed and names the browser journeys that failed.

   To say more about each journey, iterate over `FailedJourneys`:

   ```
   *{{.JobID}}* failed{{range .FailedJourneys}}
   {{.Title}}: {{.FailedStep}} {{.Error}}{{end}}
   ```

Slack validates that the posted JSON contains a `text` field and returns
`400 no_text` without one, so the Message template field is required when
posting to Slack.

**Email** support is coming in a future release.

:::tip
Add a Notify action with **On failure** after a replay to get an alert any time the scheduled replay misses its goals or a browser journey fails.
:::
