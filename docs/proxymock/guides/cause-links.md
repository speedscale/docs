---
title: Find what each inbound message caused
description: "Run proxymock discover on a recording of a router, gateway or webhook dispatcher to see which inbound message caused each outbound message, where each kind of message is passed on to, and the evidence behind every link, with no trace IDs or OpenTelemetry."
sidebar_label: Find what a message caused
sidebar_position: 11
---

# Find what each inbound message caused

A service that receives a message and passes it on, such as a router, a gateway or a webhook dispatcher, produces two kinds of traffic: the messages that arrive and the messages it sends. Nothing in the protocol says which arrival produced which send. With trace context on every hop you can read it from the trace. Without it, the usual guess is timing, and timing is wrong as soon as two messages overlap.

`proxymock discover` reads a recording once and joins each outbound message to the inbound message that caused it, using values the two messages share. It then says what the service does with each kind of message: where it passes them on to, in what order, and which fields it carries through. It needs no trace IDs, no OpenTelemetry and no code changes.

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
Relay patterns: 2
Shared values ignored: 1 (on more inbound messages than can tell them apart)

Relay patterns

POST router.local/events  12 messages  [content, applied]  rp_6d5165d141acb15b
  when request body type has one value (see c751728d)
  1. POST billing.local/hooks/order  12 sent, before the reply
       header x-request-id = header x-request-id
       request body order.amount = request body amount
       request body order.id = request body orderId
       request body sentAt varies with no source
  2. POST shipping.local/hooks/shipment  12 sent, before the reply
       request body orderId = request body orderId
       request body warehouse is constant

POST router.local/events  8 messages  [content, applied]  rp_0e3b5f32934ace3f
  when request body type has one value (see d5d7bb20)
  1. POST crm.local/hooks/user  8 sent, after the reply
       request body userId = request body userId

Applied

10:00:00.000  POST router.local/events  c751728d
  -> POST billing.local/hooks/order  73c9eb65  [propagated]  header x-request-id; request body orderId = request body order.id  cl_4e1d1bd1a2c42711
  -> POST shipping.local/hooks/shipment  016555cb  [propagated]  header x-request-id; request body orderId  cl_61ecd853b7221716

10:00:00.800  POST router.local/events  d5d7bb20
  -> POST crm.local/hooks/user  737f9b64  [propagated]  header x-request-id; request body userId  cl_91958129e738f896
```

The relay patterns come first; [Read a relay pattern](#read-a-relay-pattern) explains them. Under "Applied", each inbound message is listed with the outbound messages it caused. The short ID after each operation is the start of the RRPair's UUID. The text after the tier says where the shared value was found on each side: `request body orderId = request body order.id` means the inbound message's `orderId` reappeared as `order.id` in the outbound one. Each message is named by its method, host and path, with an ID in the path shown as `{}`, as in `PUT billing.local/invoices/{}/lines`. Evidence is named by location, and header and body values are never printed.

The `cl_` and `rp_` IDs at the end name a link or a pattern when you [accept or reject](#accept-or-reject-a-recommendation) it. Add `-o json` for every link and pattern with full UUIDs, evidence and timestamps.

## Read a relay pattern

A relay pattern is what the links on one endpoint add up to. It answers what you would need to know to stand in for the service: when this kind of message arrives, what does it send, where, and with which fields.

- **Destinations** are numbered in the order they were recorded. If some messages reached them in another order, the pattern says the order varied.
- **Before or after the reply** says whether the service made the call before it answered the inbound message or after.
- **Fields** say where each value in the outbound message comes from. `request body order.id = request body orderId` means it always equals that inbound field. "Constant" means it had one value on every message. "Varies with no source" means it changed and nothing in the inbound message explains it, such as a timestamp or a generated ID.
- **When** names the inbound field that separates messages that go to different destinations, here the event type. The value is not printed; the short ID is an example message to look at.

When no inbound field separates the messages, the pattern says so and waits for you to accept it. A pattern is as strong as the weakest link it needs: built only from applied links it is applied, otherwise it is a recommendation.

A pattern describes what the recording shows. From a single message, a field that equals an inbound field is listed as carried through and every other field as constant, because one message cannot show a field changing. Record a few messages of each kind for a pattern you can rely on.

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
Relay patterns: 2

Recommended (not applied until accepted)

10:00:00.800  POST router.local/events  d5d7bb20
  -> POST billing.local/hooks/order  ec253e4b  [order]  in flight when the outbound message was sent (1 other inbound message fit)  cl_3cc00259934dafe3

10:00:00.850  POST router.local/events  2ce190c5
  -> POST billing.local/hooks/order  ec253e4b  [order]  in flight when the outbound message was sent (1 other inbound message fit)  cl_d4ae61d339ea4526
```

The same outbound message is listed under both inbound messages that were in flight when it was sent. proxymock does not pick one. At most 3 inbound messages are recommended for one outbound message, nearest in time first, and the count of the others is shown.

If most of a report is recommendations at the `order` tier, the service is not passing any identifier through. Forwarding one header, or keeping one ID in the payload, is enough to turn those into applied links.

Discovery also recommends changes to how requests are grouped into [sessions](../../guides/linked-sessions.md):

- **Session join.** Two actors share evidence that they are one, but joining them would have made an actor too large to trust. The recommendation names both and the shared field.
- **Session key.** The recorded session key changes on nearly every request, while another field, such as an order ID, comes back across them. The recommendation names that field.

## Accept or reject a recommendation

Accept a recommendation to have it treated as fact:

```bash
proxymock discover accept --in proxymock/recorded-2026-12-14_10-00-00.000000Z --id cl_61ecd853b7221716
```

Accepting one cause of an outbound message settles it, so its other candidates are no longer recommended. `proxymock discover reject` takes the same flags and makes discovery ignore an item, including one that strong evidence applied. Either decision can be reversed with the other command.

Decisions are stored with the recording, in `.proxymock/discovery-decisions.json` under the `--in` directory, and are used every time discovery reads it. If the recording later no longer holds the evidence for something you accepted, it stays applied and is marked "no longer supported by this recording".

## From an AI assistant

`discover` is also a tool of the [proxymock MCP server](../how-it-works/mcp-tools.md), so an AI coding assistant can ask what a recorded message caused while it works on the service. The tool takes the same recording directories and returns the text report. Its `accept` and `reject` actions store the same decisions as the commands above.

## Limits

- Links are made for HTTP messages. Other protocols in the recording are counted but not linked.
- Both messages must come from the same recorded service. A message that crosses from one service's recording to another's is not joined.
- A value is used only if it looks like an identifier: at least 6 characters with a digit in it and no spaces, and not a timestamp, a decimal number or a URL. A whole request body counts when it is at least 32 bytes.
