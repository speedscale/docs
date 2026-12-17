---
title: IBM MQ
description: "Replay recorded IBM MQ messages in your Kubernetes cluster, with IBM's Java client supplied from an image of your own."
sidebar_position: 14
---

## Background

Speedscale replays IBM MQ messages by putting them on the queues of a test queue manager, where your service consumes them again. It uses IBM's Java client for this. Speedscale does not ship that client: you supply it, in a container image of your own.

To record messages, mock a queue or run a replay on your machine, see [Record IBM MQ traffic](../../proxymock/message-brokers/record/ibm-mq.md).

## Supply IBM's client {#client-image}

**1. Build an image** with Java 11 or later and the client jar, and push it to a private registry your cluster can pull from:

```dockerfile
FROM eclipse-temurin:21-jre
COPY com.ibm.mq.allclient.jar /opt/mqm/java/lib/
```

An image you already have works too, if it has a `java` command and the jar as a file. A Spring Boot app's image usually does not, because the jar is packed inside the app's own jar.

**2. Name the image** in the values of the Speedscale operator chart, and upgrade the release:

```yaml
replayComponents:
  ibmmq:
    image: registry.example.com/ibm-mq-client:1
    clientLibrary: /opt/mqm/java/lib
    imagePullSecrets:
      - name: my-registry
```

In a namespaced install the same block goes in `namespaced.replayRuntime.ibmmq`. The pull secret has to exist in the namespace the replay runs in.

The image is set here, and not in a test config, because it decides what code runs in your cluster. It runs as a sidecar container beside the generator and responder, only in replays that have IBM MQ messages. The cluster needs Kubernetes 1.29 or later, the first version that has sidecar containers on by default.

## Replay in your cluster

**1. Push the recording** to Speedscale cloud as a snapshot.

**2. Name the test queue manager** in a test config, in the dashboard's test config editor or as JSON:

```json
{
  "generator": {
    "ibmmq": {
      "address": "mq.test.svc:1414",
      "channel": "DEV.APP.SVRCONN",
      "credentials": {
        "username": "${{secret:mq-credentials/username}}",
        "password": "${{secret:mq-credentials/password}}"
      }
    }
  }
}
```

Speedscale mounts the secret into the replay, so it only has to exist in the namespace of the workload you replay. [Connect to the broker](../../proxymock/message-brokers/connect-to-the-broker.md#ibm-mq) lists every field. The recorded queue manager is never used, so a replay without this block skips the IBM MQ messages and says so in the report.

**3. Point your service at the same queue manager** and start the replay. The queues have to exist before it starts. Other mocked hosts are redirected to the Speedscale responder, but the queue manager is not: your service keeps the connection it is configured with.

:::caution
Use a queue manager that only this test uses. A replay puts messages on its queues, and the mock takes messages off them.
:::

## Read the report

Each message shows its queue, its descriptor and its body. When the recording has a reply, the replay waits for the new one, and the `httpResponseBody` assertion compares the two. The latency is the time from the request to the reply. For a message with no recorded reply, it is only the time the queue manager took to accept the message, not the time your service took to process it.

A refused message shows the MQ reason code as its status:

| Reason | What to check |
|---|---|
| 2035 | The user is not authorized for the queue, the channel or the queue manager |
| 2059 | The queue manager cannot be reached at that address |
| 2085 | The queue does not exist on the test queue manager |
