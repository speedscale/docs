---
title: TLS Support
description: "Enable TLS support in Speedscale by configuring inbound and outbound interception with annotations for secure API traffic management."
sidebar_position: 2
---

import LanguageSpecificTLSConfiguration from './\_language_specific_tls_config.mdx';
import Mermaid from '@theme/Mermaid';

# TLS Support

TLS interception and unwrapping is not enabled by default, but can be done so with annotations to your workload.

:::warning Sidecar capture is deprecated for cluster-wide installs
Sidecar capture is deprecated for cluster-wide operator installs and is the capture method for [namespace-scoped installs](/getting-started/installation/install/kubernetes-namespaced). For new cluster-wide installs, use the [eBPF collector](/reference/ebpf-traffic-collection) to capture supported TLS traffic without certificates or proxy configuration. The TLS guidance below applies to namespace-scoped installs, existing sidecar deployments and workloads that do not meet the eBPF requirements.
:::

:::tip Remember
When using the annotation examples below, be sure to _add_ them to any existing annotations on your workload. It's common to delete existing annotations or add the annotations in the wrong place (like on the pod instead of the deployment) in this step.
:::

<iframe src="https://www.youtube.com/embed/CyeBytH_U7A?rel=0&modestbranding=1" width="640" height="582" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>

## TLS Inbound Interception

The sidecar will be listening for incoming requests, and must present to the client the correct
certificate. Because you already have TLS configured, the cert files you are using must be provided to the
sidecar. There are three available settings:

- `tls-in-secret` (required) is the name of the Kubernetes secret
- `tls-in-private` (optional) is the filename of the private key inside the secret (default: `tls.key`)
- `tls-in-public` (optional) is the filename of the public cert inside the secret (default: `tls.crt`)

When your deployment is injected, the sidecar will have an extra environment variable `TLS_IN_UNWRAP=true`,
`TLS_IN_PUBLIC_KEY`, `TLS_IN_PRIVATE_KEY` and a volume mount to access the files from the provided secret.

```yaml
annotations:
  sidecar.speedscale.com/inject: "true"
  sidecar.speedscale.com/tls-out: "true"
  sidecar.speedscale.com/tls-in-secret: "my-tls-secret"
  sidecar.speedscale.com/tls-in-private: "tls.key"
  sidecar.speedscale.com/tls-in-public: "tls.crt"
```

## TLS Outbound Interception

To unwrap outbound TLS calls there are multiple steps required:

- Configure the sidecar to enable outbound TLS interception
- Configure your application to trust the new TLS Certificates
- If you are using `forward` or `dual` proxy mode, separately configure the application runtime to route
  outbound traffic through the sidecar

When your deployment is injected, the sidecar will have an extra environment variable `TLS_OUT_UNWRAP=true`
and a volume mount to access the files from the `speedscale-certs` secret. The operator will automatically
create a secret named `speedscale-certs` and put into the namespace. All that is required is to add this
annotation to your deployment:

```yaml
annotations:
  sidecar.speedscale.com/inject: "true"
  sidecar.speedscale.com/tls-out: "true"
```

Enabling `tls-out` does not change how the application routes outbound traffic. It only enables TLS
interception after traffic is already flowing through the sidecar.

## Mutual Authentication for Outbound Calls

If your backend system requires [Mutual Authentication](https://tools.ietf. Org/html/rfc8120) (aka Mutual
TLS or 2-Way TLS), this requires configuring the sidecar with an additional X509 key pair. During the TLS
handshake, the backend system will request a Client Certificate. This is the certificate that goproxy will
present. There are three available settings:

- `tls-mutual-secret` (required) is the name of the Kubernetes secret
- `tls-mutual-private` (optional) is the filename of the private key inside the secret (default: `tls.key`)
- `tls-mutual-public` (optional) is the filename of the public cert inside the secret (default: `tls.crt`)

When your deployment is injected, the sidecar will have extra environment variables `TLS_MUTUAL_PUBLIC_KEY`
and `TLS_MUTUAL_PRIVATE_KEY` and a volume mount to access the files from the provided secret. You must
provide a Kubernetes secret that has the TLS private key and public cert. The name of the secret and the names
of the files can be provided to `operator` to inject automatically.

```yaml
annotations:
  sidecar.speedscale.com/inject: "true"
  sidecar.speedscale.com/tls-out: "true"
  sidecar.speedscale.com/tls-mutual-secret: "my-tls-secret"
  sidecar.speedscale.com/tls-mutual-private: "tls.key"
  sidecar.speedscale.com/tls-mutual-public: "tls.crt"
```

### Trusting TLS Certificates

Now that TLS outbound calls are intercepted by [goproxy](/reference/glossary.md#goproxy), you must configure your application to trust the speedscale-certs from your cluster or goproxy will report errors and TLS traffic will not be decrypted.

Speedscale will attempt to use the Root CA Cert in the `speedscale-certs` secret. Intercepted TLS calls will
have a new cert that is generated from this Root CA. So your application needs to trust this Root CA for TLS
calls to be handled automatically.

:::danger
Configuring TLS trust is, in most cases, language specific. Every runtime language has different characteristics and if you do not configure this correctly you will get TLS/SSL errors. Always configure this in a controlled environment first.
:::

:::note
TLS trust and outbound proxy routing are separate requirements. Trusting the Speedscale CA does not tell the
runtime to use the sidecar's forward proxy, and proxy configuration alone does not make the runtime trust the
Speedscale CA when `tls-out` is enabled.
:::

For Java specifically, `sidecar.speedscale.com/tls-java-tool-options: "true"` only adds the default
truststore settings. It does not add `-Dhttp.proxyHost`, `-Dhttp.proxyPort`, `-Dhttps.proxyHost`, or
`-Dhttps.proxyPort`. If you need the operator to write a fully merged `JAVA_TOOL_OPTIONS` value, use
`sidecar.speedscale.com/tls-java-tool-options-value`; if both annotations are present, the custom value wins.
See the [Java reference](/reference/languages/java.md) for the combined in-cluster example.

<LanguageSpecificTLSConfiguration />

## How Does It Work?

The following explanations are provided for engineers seeking a deeper understanding of how TLS unwrapping takes place. Tools like [envoy](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/listeners/listeners#tcp) follow an almost identical procedure with their sidecars and this is not Speedscale-specific knowledge. Also keep in mind that Speedscale supports alternative ingest mechanisms including HTTP file and Postman collection import. See the [integrations](/guides/integrations/import/http_wire.md) section for more information.

### Inbound

Your application is already presenting a public TLS certificate to clients, and the clients must trust this certificate. That means they are either “real” certificates signed by a public CA (certificate authority) or they are otherwise managed certificates using a tool like cert-manger in Kubernetes. Since the certificates are already present in the cluster and your app presents them to clients as trustworthy, Speedscale simply needs to know where the certificates are located so it can decode a copy of the traffic in the same way the service does. Conceptually, it looks like this:

```mermaid
sequenceDiagram
  actor client
  participant iptables
  participant sidecar
  participant cert_secret
  actor service

  client->>iptables: HTTP request
  iptables->>sidecar: redirect to sidecar
  sidecar->>cert_secret: use cluster cert
  service->>cert_secret: use cluster cert
  sidecar->>service: real request
```

In this mode, the sidecar is acting as a passthrough. It copies the traffic to the Speedscale forwarder, but does not modify the traffic itself.

### Outbound

<div className="docs-diagram-scroll" style={{'--docs-diagram-width': '800px'}} tabIndex={0} role="region" aria-label="Sidecar outbound request and response">

```mermaid
sequenceDiagram
    participant App as Application
    participant Sidecar as Sidecar proxy
    participant Remote as External service
    Note over App,Remote: Existing sidecar deployments, simplified message flow
    App->>Sidecar: Outbound request redirected by iptables
    Sidecar->>Remote: Forward request
    Remote-->>Sidecar: Response
    Sidecar-->>App: Return response
    Note over App,Remote: Certificate trust and TLS setup remain in the accompanying text
```

</div>

- The application makes it’s call as normal for instance to `https://example.com:443`
- The iptables rule modifies the intended destination and changes the port to `4140` where the sidecar is listening, and the sidecar initiates the outbound call transparently to the application (no code change required).
- The sidecar checks the application client request to determine if the TLS handshake is starting and finds the intended destination.
- The sidecar generates a TLS certificate for the SNI hostname ( [`example.com`](http://example.com) in our case) that will expire in 1 hour and signs with the Cluster Root CA that was created as part of the operator installation. The certificate is stored in the sidecar local cache which it will use for the next hour.
- As long as the application is properly configured to trust the Cluster Root CA, the certificate will match both the domain being accessed as well as be a trusted certificate.
- After this successful handshake, the sidecar has access to all of the details of the request and the response. Note that because this is at the transport layer it works for non-HTTP protocols like databases and queue systems as well.

In this mode, the sidecar is actively re-signing traffic so that your service is interacting with the Speedscale sidecar and the sidecar is then interacting with the external service. This is similar to tools like [mitmproxy](https://mitmproxy.org/).

:::tip
Speedscale also supports [eBPF-based traffic collection](/reference/ebpf-traffic-collection) which captures TLS traffic without certificates, proxies, or application changes.
:::
