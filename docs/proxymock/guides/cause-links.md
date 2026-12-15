---
title: Find what each inbound message caused
description: "Run proxymock discover on a recording of a router, gateway or webhook dispatcher to see which inbound message caused each outbound message it sent, with the evidence behind every link and no trace IDs or OpenTelemetry."
sidebar_label: Find what a message caused
sidebar_position: 11
---

# Find what each inbound message caused

A service that receives a message and passes it on, such as a router, a gateway or a webhook dispatcher, produces two kinds of traffic: the messages that arrive and the messages it sends. Nothing in the protocol says which arrival produced which send. With trace context on every hop you can read it from the trace. Without it, the usual guess is timing, and timing is wrong as soon as two messages overlap.

`proxymock discover` reads a recording once and joins each outbound message to the inbound message that caused it, using values the two messages share. It needs no trace IDs, no OpenTelemetry and no code changes.

## Record both sides

The recording must hold the service's inbound and outbound traffic together. Record the service with proxymock as usual, so that requests to it and its calls to other hosts land in the same recording directory. See [Record traffic](../getting-started/quickstart/quickstart-cli.md).

## Run discover

```bash
proxymock discover --in proxymock/recorded-2026-12-14_10-00-00.000000Z
```

From a recording of a router that forwards order events to a billing and a shipping service, and user events to a CRM, shortened:

```text
Discovery: 52 messages (20 inbound, 32 outbound)
Cause links: 32 applied, 0 recommended
Shared values ignored: 1 (on more inbound messages than can tell them apart)

Applied

10:00:00.000  POST router.local/events  c751728d
  -> POST billing.local/hooks/order  73c9eb65  [propagated]  header x-request-id; request body orderId = request body order.id
  -> POST shipping.local/hooks/shipment  016555cb  [propagated]  header x-request-id; request body orderId

10:00:00.400  POST router.local/events  2c94843d
  -> POST billing.local/hooks/order  46b677af  [content]  request body orderId = request body order.id
  -> POST shipping.local/hooks/shipment  9f04605f  [content]  request body orderId

10:00:00.800  POST router.local/events  d5d7bb20
  -> POST crm.local/hooks/user  737f9b64  [propagated]  header x-request-id; request body userId
```

Each inbound message is listed with the outbound messages it caused. The short ID after each operation is the start of the RRPair's UUID. The text after the tier says where the shared value was found on each side: `request body orderId = request body order.id` means the inbound message's `orderId` reappeared as `order.id` in the outbound one. Each message is named by its method, host and path, with an ID in the path shown as `{}`, as in `PUT billing.local/invoices/{}/lines`. Evidence is named by location, and header and body values are never printed.

Add `-o json` for every link with its full UUIDs, evidence and timestamps.

## How a link is made

A link needs a value both messages hold. The tier says how strong that evidence is:

| Tier | Evidence |
| --- | --- |
| `propagated` | A value in a carrier field on both sides: a trace ID or a forwarded header such as `X-Request-Id` |
| `content` | An ID from the inbound message, or its whole payload, reappearing in the outbound message |
| `order` | Timing alone |

A link is applied when its evidence points to exactly one inbound message. A carried value is tried before a payload value, so a forwarded request ID decides the link even when several inbound messages mention the same customer.

A value on more than 4 inbound messages of one endpoint, such as a tenant ID or a static token, is shared state rather than something one message brought in. It links nothing, and the report counts it under "Shared values ignored".

Timing can rule a link out, since a message cannot cause something sent before it arrived. Timing never makes a link.

## Recommendations

When the evidence does not settle on one inbound message, the link is a recommendation. This happens when the same value sits on several inbound messages, or when the two messages share no value at all and only their order in time relates them. From the same router recorded without any IDs in its messages:

```text
Cause links: 0 applied, 40 recommended

Recommended (not applied until accepted)

10:00:00.800  POST router.local/events  d5d7bb20
  -> POST billing.local/hooks/order  ec253e4b  [order]  in flight when the outbound message was sent (1 other inbound message fit)

10:00:00.850  POST router.local/events  2ce190c5
  -> POST billing.local/hooks/order  ec253e4b  [order]  in flight when the outbound message was sent (1 other inbound message fit)
```

The same outbound message is listed under both inbound messages that were in flight when it was sent. proxymock does not pick one. At most 3 inbound messages are recommended for one outbound message, nearest in time first, and the count of the others is shown.

If most of a report is recommendations at the `order` tier, the service is not passing any identifier through. Forwarding one header, or keeping one ID in the payload, is enough to turn those into applied links.

## From an AI assistant

`discover` is also a tool of the [proxymock MCP server](../how-it-works/mcp-tools.md), so an AI coding assistant can ask what a recorded message caused while it works on the service. The tool takes the same recording directories and returns the text report.

## Limits

- Links are made for HTTP messages. Other protocols in the recording are counted but not linked.
- Both messages must come from the same recorded service. A message that crosses from one service's recording to another's is not joined.
- A value is used only if it looks like an identifier: at least 6 characters with a digit in it and no spaces, and not a timestamp, a decimal number or a URL. A whole request body counts when it is at least 32 bytes.
