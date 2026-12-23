---
title: Sidecar capture
description: "Configure proxy sidecar capture. Sidecar capture is deprecated for cluster-wide operator installs and is the capture method for namespace-scoped installs."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Sidecar capture

:::info When to use sidecar capture
Sidecar capture is deprecated for cluster-wide operator installs and is the capture method for [namespace-scoped installs](/getting-started/installation/install/kubernetes-namespaced). A namespace-scoped installation has no admission webhook, so use [namespaced sidecar capture](/guides/capture/sidecar-namespaced) there instead of the annotation workflow below. eBPF is the standard default for the cluster-wide operator. See [Kubernetes capture with eBPF and Java Agent](/guides/capture/kubernetes). The annotation workflow on this page needs the cluster-wide operator, and also covers workloads that do not meet the eBPF requirements. Sidecar capture redirects application traffic and has its own permissions and TLS configuration.
:::

In Kubernetes, Speedscale employs a sidecar (also known as `goproxy`) to capture network level traffic for individual services. The sidecar uses two server sockets to capture traffic:

- Port 4143 - used to capture inbound traffic
- Port 4140 - used to capture outbound traffic

The sidecar or init container uses these ports "intercept" traffic transparently. Here is a basic diagram that shows a client making a call to a service under test, and that service makes subsequent calls to other backend systems. Of course some calls may use an http port like 80 or 8080 (or pick your favorite port), other times the service may use https on port 443 and be using TLS traffic.

<div className="docs-diagram-scroll" style={{'--docs-diagram-width': '1400px'}} tabIndex={0} role="region" aria-label="Sidecar traffic routing">

```mermaid
flowchart LR
    client["Client<br/>destination :443"]
    subgraph workload["Workload with sidecar"]
        inbound["Inbound proxy<br/>:4143"]
        app["Application<br/>:443"]
        outbound["Outbound proxy<br/>:4140"]
        inbound -->|"original destination"| app
        app -->|"redirected outbound"| outbound
    end
    client -->|"transparent redirect"| inbound
    outbound -->|"HTTP :8080"| http["HTTP service"]
    outbound -->|"HTTPS :443"| https["HTTPS service"]
    classDef proxy fill:#fff1d7,stroke:#b97616,color:#5c3b0a,stroke-width:1.5px;
    classDef app fill:#e5f3ed,stroke:#5d9480,color:#204c3e,stroke-width:1.5px;
    class inbound,outbound proxy;
    class app app;
```

</div>
The Speedscale sidecar proxy, [goproxy](/reference/glossary.md#goproxy), is
used to collect data from an existing application.  To capture
[traffic](/reference/glossary.md#traffic), requests to and from your
application will need to be routed through the proxy.

<iframe src="https://www.youtube.com/embed/0bdI6vhNavQ?rel=0&modestbranding=1" width="640" height="582" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>

:::tip
The [envoy](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/listeners/listeners#tcp) proxy (aka Istio) uses the same architecture to redirect traffic. Your platform or security team may already be familiar with this approach.
:::

## Installation {#installation-fallback}

There are several ways to install the sidecar in your cluster.  See the [proxy
configuration reference](../../../reference/proxy_config.mdx) for proxy configuration
outside of a cluster.

<Tabs>

<TabItem value="webapp" label="Web App">

From the [Speedscale web app](https://app.speedscale.com/) click on `Add
service` to launch the add service wizard which will walk you through
configuration and verification tailored to your environment.

</TabItem>

<TabItem value="annotation" label="Kubernetes Annotation">

With cluster access you can add the sidecar with an annotation on your
workload.

Please ensure the [Kubernetes Operator](../install/kubernetes-operator.md) is
running in your cluster before moving on.

Select the workload (daemonset, deployment, statefulset, job or replicaset)
you'd like to monitor and add the following annotation:

```yaml
annotations:
  sidecar.speedscale.com/inject: "true"
```

That's it. Next time you deploy you can check the pods with get pods.

```
kubectl -n <namespace> get pods
```

You should notice your container count increases by one and data should be flowing.

```
NAME                            READY   STATUS    RESTARTS   AGE
carts-xxxxxxxxxx-xxxxx          2/2     Running   0          38d
```

By default, the Speedscale init container starts after any existing init
containers in the workload.

</TabItem>

</Tabs>

## Removal

If you already have the sidecar installed, but you need for it to be removed,
you may either set the `sidecar.speedscale.com/inject` annotation to `false`,
or remove it:

```yaml
annotations:
  sidecar.speedscale.com/inject: "false"
```

After deploying or patching your deployment, you should notice your container
count decrease by one and the sidecar is no longer attached.

Use `speedctl uninstall` to remove all Speedscale components.


## Permissions

When deploying the Speedscale sidecar and its init container, certain Kubernetes permissions are required to ensure proper functionality. Below are the permissions needed for both the init container and the sidecar.

### Sidecar Permissions

The sidecar itself requires the following permissions:
```yaml
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        add:
        - NET_RAW
        - NET_ADMIN
      privileged: false
      runAsNonRoot: false
      runAsUser: 0
```

### Init Container Permissions

The init container requires the following security context settings:

```yaml
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        add:
        - NET_RAW
        - NET_ADMIN
      privileged: false
      runAsNonRoot: false
      runAsUser: 0
```

### Cluster RBAC

You can find the cluster RBAC settings by looking at the latest version of the Speedscale [helm chart](https://github.com/speedscale/operator-helm) in this file `/operator-helm/charts/<version>/templates/rbac.yaml`. The location of this file changes based on the version you are using but here is an [example](https://github.com/speedscale/operator-helm/blob/main/charts/2.3.636/templates/rbac.yaml) of the file for version 2.3.636.
