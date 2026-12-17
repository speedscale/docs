---
title: Record IBM MQ traffic
sidebar_label: IBM MQ
description: "Record IBM MQ messages with proxymock through your own copy of IBM's Java client, from a streaming queue or a stand-in queue, whatever language or API the application uses."
---

# Record IBM MQ traffic

proxymock records IBM MQ messages by connecting to your queue manager like any other application and reading copies of them. It does not decode IBM's network protocol, so it does not matter whether your app uses JMS, the MQI in C or COBOL, .NET, Go or Python: every message on the queue is recorded the same way, with its descriptor, its headers and its body.

That needs two things from you: IBM's Java client, which Speedscale does not ship, and a queue that holds the copies.

## Before you start {#client-library}

1. **Java 11 or later**, on your `PATH` or in `JAVA_HOME`.
2. **IBM's client for Java.** Use the copy your organization already has: `com.ibm.mq.allclient.jar`, or `com.ibm.mq.jakarta.client.jar`. It is in `java/lib` of an IBM MQ installation, and in the build of most Java apps that use MQ. A Spring Boot jar holds it inside `BOOT-INF/lib`, so extract it first.

Put the jar in your workspace, for example at `proxymock/lib/com.ibm.mq.allclient.jar`. Do not commit it to a public repository. proxymock starts it in a separate Java process and never uploads it.

You also need a server-connection channel, and a user that may get from the queues named in `readFrom` below.

## Give proxymock a copy of each message {#copies}

Reading a message takes it off its queue, so proxymock must never read a queue your app reads. There are two ways to give it a queue of its own.

| | Streaming queue | Stand-in queue |
|---|---|---|
| How it works | The queue manager puts a copy of each message on a second queue | The sender puts to a second queue, and proxymock passes each message on to the real one |
| IBM MQ version | 9.2.3 or later | Any |
| What changes | One attribute of the queue | The queue name the sender uses |
| If proxymock stops | Your app is not affected | Messages wait on the stand-in queue |

Use a streaming queue where you can, because proxymock is then not in the path of your messages. An MQ administrator sets it up with `runmqsc`:

```text
DEFINE QLOCAL(ORDERS.COPY)
ALTER QLOCAL(ORDERS) STREAMQ(ORDERS.COPY)
DEFINE QLOCAL(ORDERS.REPLY.COPY)
ALTER QLOCAL(ORDERS.REPLY) STREAMQ(ORDERS.REPLY.COPY)
```

The last two lines copy the replies, which a recording needs to have both halves of a request.

Turn it off again with `ALTER QLOCAL(ORDERS) STREAMQ(' ')`, and the same for `ORDERS.REPLY`. While it is on and nothing reads the copies, they collect on the second queues.

## Record

Describe the connection and the queues in `proxymock/ibmmq.json`:

```json
{
  "connection": {
    "address": "mq.example.com:1414",
    "channel": "DEV.APP.SVRCONN",
    "credentials": {"username": "app", "password": "${{secret:mq/password}}"},
    "clientLibrary": "lib/com.ibm.mq.allclient.jar"
  },
  "queues": [
    {"queue": "ORDERS", "readFrom": "ORDERS.COPY", "consumed": true},
    {"queue": "ORDERS.REPLY", "readFrom": "ORDERS.REPLY.COPY"}
  ]
}
```

Then record, and use your app:

```bash
proxymock record --ibmmq proxymock/ibmmq.json
```

A relative `clientLibrary` starts at the `proxymock` directory. The password above is read from the file `proxymock/secrets/mq/password`. [Connect to the broker](../connect-to-the-broker.md#ibm-mq) lists every connection field, including TLS.

Each entry of `queues` has these fields:

| Field | What it is |
|---|---|
| `queue` | The queue your apps use. The recording has this name. |
| `readFrom` | The queue proxymock takes messages off: the streaming queue or the stand-in |
| `forwardTo` | For a stand-in queue, the real queue each message is passed on to |
| `consumed` | `true` when the app you are testing reads this queue. Its messages become tests. Leave it out for queues the app puts to, whose messages become mocks. |

With a stand-in queue, the sender puts to `ORDERS.IN` and proxymock passes each message on:

```json
{"queue": "ORDERS", "readFrom": "ORDERS.IN", "forwardTo": "ORDERS", "consumed": true}
```

A message is only taken off the stand-in once it is on the real queue. If the put fails, it stays where it was.

## What gets recorded

- **A request and its reply** become one entry, with the command `Request`. The reply is matched to the request by its correlation ID, so list the reply queue too. `replyWait` at the top level of the file, 30 seconds by default, is how long a request waits for it. A request with no reply by then is recorded alone.
- **Any other message** is an entry with the command `Put`.
- **The location** is the queue.

Text is decoded from the character set the message names, including EBCDIC. A body that is not text, such as a record with packed decimals, is kept as bytes.

**Temporary reply queues.** An app can ask for replies on a temporary queue, which the queue manager makes from a model queue. To record those replies, set `STREAMQ` on the model queue, and add an entry with the model queue's name as `queue` and its streaming queue as `readFrom`. They are matched when the reply's correlation ID is the request's message ID, which is the MQ default. Without this, the requests are recorded without their replies.

| To see | Filter |
|---|---|
| Every IBM MQ message | `(tech IS "IBM MQ")` |
| Requests that were answered or expected an answer | `(tech IS "IBM MQ") AND (command IS "Request")` |
| One queue | `(tech IS "IBM MQ") AND (location IS "ORDERS")` |

## Read the recording

Open the recording with `proxymock web` and select a message in **Requests**. The **Request** and **Response** tabs open on an **IBM MQ** sub-tab with the queue, the message descriptor, the message properties and the body.

## In a cluster

The Speedscale sidecar and the eBPF collector do not record IBM MQ messages. Run `proxymock record --ibmmq` on a machine that can reach the queue manager, then push the recording to Speedscale cloud to [replay it in your cluster](../../../guides/message-brokers/ibm-mq.md).

## Next

- [Mock a queue](../mock-a-broker.md#ibm-mq)
- [Test a consumer](../test-a-consumer.md#ibm-mq)
- [Connect to the queue manager](../connect-to-the-broker.md#ibm-mq)
