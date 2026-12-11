---
title: Alert on an error inside a 200 response
description: "A recipe for a Speedscale traffic monitor: find 200 responses whose body carries an error in the traffic viewer, create a monitor from that filter, and page the on-call engineer through PagerDuty."
sidebar_position: 7
---

# Alert on an error inside a 200 response

Some APIs answer `200 OK` and put the failure in the body:

```json
{
  "status": "error",
  "code": "PAYMENT_DECLINED",
  "message": "The card was declined."
}
```

Error-rate alerts built on status codes do not see these. A [traffic monitor](../../concepts/traffic-monitors.md) reads the body, so it can.

This recipe goes from a filter in the traffic viewer to a page in PagerDuty. The service is called `checkout` here. Use your own service and your own error field.

## Before you start

- The service's traffic is captured, and you can see it in the traffic viewer.
- The response bodies are JSON and smaller than 3 MB. See [Limits](./limits.md).
- You have the Developer role or above to create the monitor. An admin sets up the PagerDuty connection.

## 1. Find the requests in the traffic viewer

1. Open **Traffic** and choose the `checkout` service.
2. Click the **Filters** bar to open the [filter editor](../capture/filter.md#filter-editor).
3. Click **Add a filter**, pick **Response Status**, and enter `200`.
4. Click **Add a filter**, pick **Response Body**, enter the key `status` and the value `error`.
5. Click **Apply**.

The key is the path of the field in the JSON body, with dots between levels, such as `error.code` for `{"error": {"code": "..."}}`.

The viewer now lists the `200` responses that carry an error. Open a few and check that they are the failures you mean. If a field is masked by DLP, match on a field that is not: a monitor compares against the masked value.

Widen the time range to a day or a week to see how often this happens when all is well. That number is what your threshold has to sit above.

## 2. Set up the PagerDuty connection

An admin does this once for each PagerDuty service.

1. In PagerDuty, add an **Events API V2** integration to the service whose on-call engineer should be paged, and copy its **Integration Key**.
2. In Speedscale, open **Settings > Connections**, click **Add connection**, and choose **PagerDuty**.
3. Enter a name such as `Checkout on-call`, choose the **Service region**, and paste the **Integration key**.
4. Tell whoever is on call, then click **Check connection**. The alert is sent at once and pages them. When the page has arrived, click **Send recovery**.
5. Click **Save**.

See [Send alerts to PagerDuty](./pagerduty.md) for the details.

## 3. Create the monitor from the filter

1. Back in the traffic viewer, with the filter still applied, open the menu next to **Save** and choose **Create monitor from this filter**.
2. Enter a **Name**, such as `Errors in 200 responses`. Every page starts with it.
3. Leave **What it looks for** on **Payload rule**.
4. Set the condition: **Alert when a service has more than** `10` **matching requests in** `5 minutes`. Use the number you found in step 1 as a guide.
5. Set **Check every** to `1 minute` for a rule that pages. It is 5 minutes unless you change it.
6. Set **Send an open alert again** to `Every 30 minutes` if an unanswered page should repeat.
7. Under **Send alerts to**, choose `Checkout on-call`.
8. Leave the evidence snapshot on.

Read the preview before saving. It lists the services the filter covers and, for each, the matching requests and all requests over the last 15 minutes. If `checkout` runs in several clusters or namespaces, each one is listed and counted on its own. Add a cluster or namespace to the filter to cover only production.

Click **Create monitor**.

If you would sooner alert on a share of requests, choose **% of its requests matching** and a percentage. A share stays meaningful as traffic grows. A count pages on the first few failures even when traffic is low.

## 4. What happens when it alerts

When `checkout` returns more than 10 such responses within 5 minutes:

1. Two to three minutes later, the monitor opens an alert and cuts an evidence snapshot of the matching requests.
2. PagerDuty opens an incident titled `Errors in 200 responses: checkout in breach` and pages the on-call engineer.
3. The incident's details carry the counts, such as "12 of 1800", and up to three example requests with their trace ids. Its links go to the alert and to the evidence snapshot in Speedscale.
4. The engineer opens the evidence snapshot and reads the failing requests and responses as they were captured. The snapshot can be [replayed](../replay/README.md) against a fix.
5. While the breach lasts, the incident gets an update every 30 minutes.
6. When `checkout` has stayed at 10 or fewer for a whole 5 minutes, the alert resolves and PagerDuty resolves the incident.

The monitor's page in Speedscale shows the same story under **Alerts**, with each notification and whether PagerDuty accepted it.

## Variations

| To alert on | Change |
| --- | --- |
| A specific error code | Match **Response Body** `code` is `PAYMENT_DECLINED` |
| Any of several codes | Click **Add an any-of group** and add one **Response Body** row for each code |
| Errors from a dependency | Add **Direction** is outbound and **Host** is the dependency's host. The alert then names the service that made the calls |
| One endpoint only | Add **Endpoint** with the path |
| A whole namespace | Filter on the namespace in place of the service. Each service is counted on its own and the alert names the ones in breach |
