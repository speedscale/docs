---
title: Break one backend dependency
description: "Keep your own Playwright suite and your real services, and make one external dependency fail in Kubernetes. A banking app shows the whole setup: Speedscale answers a single provider call with an HTTP 500, no response or a delay, and Playwright checks what the customer sees and whether the money moved."
sidebar_label: Break a dependency
sidebar_position: 8
---

# Break one backend dependency

Your Playwright tests pass when every service is up. This guide shows how to find out what a customer sees when one service your backend calls is down. Your frontend and services keep running in Kubernetes. Speedscale answers the calls to one external provider, and a [chaos rule](../../concepts/chaos.md) breaks those answers.

Use this setup when the failure belongs between two servers. To break the calls that the browser itself makes, use [chaos rules in browser journeys](./chaos.md).

## The example

Harper moves $125 from checking to savings in a banking app. Before any money moves, the transactions service asks an external compliance provider to screen the transfer.

```mermaid
flowchart TD
  P[Playwright pod] --> F[frontend and gateway]
  F --> T[transactions service]
  T --> L[accounts, fraud, Postgres, Kafka]
  T -->|HTTPS, port 443| S[Speedscale responder and chaos rule]
  S -.->|never called| C[compliance provider]
```

Every other box above the provider is running code. The test asks two questions when compliance fails: did the money stay put, and did the page explain what happened?

## What happened in each run

| Compliance provider | What the page showed | Page answered in | Checking balance |
|---|---|---|---|
| Healthy | Transfer Successful! | 1.4 s | $4,750 to $4,625 |
| HTTP 500 | Internal server error | 1.2 s | $4,625, unchanged |
| No response | Internal server error | 5.7 s | $4,625, unchanged |
| 4-second delay | Transfer Successful! | 5.4 s | $4,375 to $4,250 |

These are single runs in a shared development cluster, so expect your times to differ.

![The transfer page after the compliance provider returned HTTP 500](./images/dependency-transfer-error.png)

The money was safe in every failed run. The message was not good enough. Harper cannot tell from "Internal server error" whether the transfer went through or whether to try again. A test that only checked the balance would have passed here.

The transactions service gives up on the provider after 5 seconds. That is why the 4-second delay only made the page slow, while a provider that never answered became a failure. Look up your service's own timeout before you choose a delay.

## Run it yourself

You need a development cluster with the [Speedscale operator](../../getting-started/installation/install/kubernetes-operator.md), plus Bash, jq, kubectl, proxymock and speedctl. The demo uses its own namespace, `banking-chaos`, and synthetic data. It requests about 3.5 GiB of memory.

Clone the app, then upload its recorded provider answers and the test configs:

```bash
git clone https://github.com/speedscale/microsvc
cd microsvc
export KUBE_CONTEXT=your-kubernetes-context
export TENANT=your-tenant-name
export SPEEDCTL_CONFIG="$HOME/.speedscale/config.yaml"

kubernetes/overlays/speedscale/responders/provision.sh --demo "$TENANT" "$SPEEDCTL_CONFIG"
for config in kubernetes/overlays/dependency-chaos/configs/*.json; do
  speedctl --config "$SPEEDCTL_CONFIG" put test-config "$config"
done
```

Deploy the app and wait for the demo customer to be created:

```bash
kubectl --context "$KUBE_CONTEXT" apply -k kubernetes/overlays/dependency-chaos/app
kubectl --context "$KUBE_CONTEXT" -n banking-chaos wait --for=condition=complete job/seed-user-pool --timeout=10m
```

Run the journey with a healthy provider, then break it:

```bash
kubernetes/overlays/dependency-chaos/run.sh healthy
kubernetes/overlays/dependency-chaos/run.sh http-500
```

The other scenarios are `no-response` and `slow-4s`. Run them one at a time, because each run points the same transactions service at a different responder. A run takes two to three minutes, and most of that is the Java service restarting.

Delete the namespace when you finish:

```bash
kubectl --context "$KUBE_CONTEXT" delete namespace banking-chaos
```

## How one dependency is isolated

Each scenario is one Kubernetes resource. `responder-only` means Speedscale sends no traffic of its own, so Playwright is the only source of requests:

```yaml
apiVersion: speedscale.com/v1
kind: TrafficReplay
metadata:
  name: compliance-http-500
  namespace: banking-chaos
spec:
  snapshotID: 495f9e5b-0781-8b93-8a8c-e244dbede076
  testConfigID: banking-compliance-http-500
  mode: responder-only
  workloadRef:
    kind: Deployment
    name: banking-transactions
  cleanup: inventory
```

The operator restarts the named workload with host aliases that send the snapshot's hosts to the responder. No application code or configuration changes. You can see the redirect on the pod:

```bash
kubectl --context "$KUBE_CONTEXT" -n banking-chaos get pods -l app=banking-transactions \
  -o jsonpath='{.items[0].spec.hostAliases}'
```

This snapshot also holds Stripe and PayPal answers, and a second resource answers for the fraud service's providers. Those all stay healthy. If your other dependencies should stay live, [create a snapshot](../creating-a-snapshot.md) that holds only the one host you want to break.

The test config carries the rule:

```json
{
  "id": "compliance-http-500",
  "name": "compliance answers HTTP 500",
  "percent": 100,
  "scope": {
    "conditions": [
      { "filters": [{ "include": true, "network_address": "api.complyadvantage.com:443" }] }
    ],
    "filterQuery": "(networkaddr IS \"api.complyadvantage.com:443\")"
  },
  "effects": [{ "status": { "codes": [500] } }]
}
```

### Include the port when you match a host

`IS` compares the whole address, port included. `(host IS "api.complyadvantage.com")` matches nothing, so the provider answers normally and the journey passes without being tested. Either form below works:

```text
(host IS "api.complyadvantage.com:443")
(host CONTAINS "api.complyadvantage.com")
```

### Hold the answer to simulate no response

The `no-response` scenario uses a 30-second delay, well past the service's 5-second timeout. The service waits and gives up, as it would with a provider that hangs:

```json
"effects": [{ "latency": { "mode": "LATENCY_MODE_FIXED", "fixedMs": 30000 } }]
```

Prefer this over the `no-response` effect when your service calls the provider over HTTP/2, which Java's built-in client does by default. Over HTTP/2 that effect currently delivers an empty HTTP 200 instead of ending the exchange.

## Prove the fault reached the service

A page error alone does not show which dependency failed. `run.sh` prints the calling service's log for the run:

```text
16:55:20.874 FraudServiceClient - Fraud check for account=25817 user=1 type=TRANSFER amount=125.0: approved=true risk=0.0625 reason=OK
16:55:20.960 PaymentComplianceService - Transfer compliance response for Transfer 25817 to 25818: status=500
java.lang.RuntimeException: Compliance screening unavailable
```

Fraud screening approved the transfer, compliance answered 500, and the service stopped before it touched either balance. If the log shows a 200 during a fault run, check the rule's scope first. The script makes this check on every run and fails when the expected answer is missing, even if the page showed an error.

## Use your own journey

Pick one test your team already trusts, then write down five things before you configure anything:

1. The service that makes the outbound call.
2. The one host it calls that you will break, with its port.
3. The service's timeout for that call.
4. What the customer should see, in the words the business would use.
5. What must stay true in the data, such as an unchanged balance.

Run the healthy case first with the responder attached. It shows that the recorded answer satisfies your service, so a later failure comes from the rule.

## Next steps

- [Chaos Engineering](../../concepts/chaos.md): every effect, and how a rule is selected.
- [Chaos rules in browser journeys](./chaos.md): break the calls the browser makes.
- [Write journeys](./write-journeys.md): record a Playwright spec from your own app.
