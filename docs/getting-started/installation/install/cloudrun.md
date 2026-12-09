---
title: Google Cloud Run
description: "Capture traffic from a Google Cloud Run service with one speedctl command that adds goproxy and the forwarder as sidecars, then replay it against the service."
sidebar_position: 9
---

:::caution
This workflow is in preview. Please send feedback in our [Slack community](https://slack.speedscale.com).
:::

`speedctl install cloudrun` adds two sidecar containers to a Cloud Run service and deploys a new revision. No Kubernetes cluster is needed.

```mermaid
flowchart LR
    client["Client"] --> ingress["Cloud Run ingress"]

    subgraph service["Cloud Run service"]
        goproxy["goproxy<br/>inbound 4143 / outbound 4140"]
        app["Your container"]
        forwarder["Forwarder"]
        goproxy --> app
        app -->|HTTP_PROXY / HTTPS_PROXY| goproxy
        goproxy --> forwarder
    end

    ingress --> goproxy
    goproxy --> dependencies["Dependencies"]
    forwarder --> cloud["Speedscale Cloud"]
```

- **goproxy** takes over the service's ingress port and passes each request to your container on the port it listened on before. Your container's outbound calls go through goproxy on `localhost:4140`, which captures them, including HTTPS.
- **The forwarder** sends the captured traffic to Speedscale. It runs in each instance, so it needs no network access other than Speedscale Cloud and is not reachable from outside the service.

## Prerequisites

1. [speedctl is installed](../../quick-start.md) and set up with your API key.
2. The [gcloud CLI](https://cloud.google.com/sdk/docs/install) is installed and logged in as a user who can deploy the service and manage Secret Manager secrets in its project, for example with the roles Cloud Run Admin, Service Account User and Secret Manager Admin.
3. The Secret Manager API is enabled in the project.

## Install

```bash
speedctl install cloudrun <service> --region <region> --project <project>
```

The command:

1. Reads the service's current definition with `gcloud run services describe`.
2. Creates the Secret Manager secrets `speedscale-tls-crt` and `speedscale-tls-key`, a certificate authority goproxy uses to capture HTTPS calls, if they do not exist. Every service in the project shares this CA.
3. Creates or updates the secret `speedscale-api-key-<tenant>` with your Speedscale API key. Services in one project can send to different tenants.
4. Lets the service's runtime service account read the three secrets.
5. Adds the sidecars, sets the environment variables below on your container, and deploys a new revision with `gcloud run services replace`.

To see the service definition it would deploy without changing anything, add `--dry-run`. The output contains no secret values.

Captured traffic appears in Speedscale under the service's name, in cluster `cloudrun` and a namespace named after the project. Change them with `--cluster` and `--namespace`.

### What changes in your container

| Variable | Value | Why |
|---|---|---|
| `PORT` | The port your container listened on | Cloud Run sets `PORT` only on the container that receives requests, which is now goproxy. |
| `HTTP_PROXY`, `HTTPS_PROXY` and their lowercase forms | `http://localhost:4140` | Sends outbound calls through goproxy. |
| `NO_PROXY`, `no_proxy` | `localhost`, `127.0.0.1`, `::1`, the metadata server, and any hosts you already listed | Keeps local calls and the service's Google credentials off the proxy. |
| `SSL_CERT_FILE`, `REQUESTS_CA_BUNDLE`, `NODE_EXTRA_CA_CERTS`, `GRPC_DEFAULT_SSL_ROOTS_FILE_PATH`, `AWS_CA_BUNDLE`, `CURL_CA_BUNDLE` | `/etc/ssl/speedscale/ca-bundle.crt` | Trusts goproxy for HTTPS. The bundle holds the usual public root CAs plus the Speedscale CA, so calls that bypass the proxy still verify. |

The bundle is mounted from an in-memory volume; your container never mounts the CA key. Your container runs as the same service account as the sidecars, though, so it can read the CA key and API key secrets through Secret Manager. Give the service its own [runtime service account](https://cloud.google.com/run/docs/securing/service-identity) instead of the Compute Engine default, which every service and VM in the project can use. Languages that ignore these variables need their own setting. See [proxy server configuration](/getting-started/installation/sidecar/proxy-modes.md#runtime-configuration-for-outbound-traffic) and [trusting TLS certificates](/getting-started/installation/sidecar/tls.md#trusting-tls-certificates). Java is the common case.

### Redact the identity token

Cloud Run passes the caller's `Authorization` header to your service. For a service that requires authentication, that is a Google identity token, and goproxy captures it like any other header. Install with a [DLP rule](/guides/dlp/index.md) that redacts it, such as the built-in `standard` rule:

```bash
speedctl install cloudrun <service> --region <region> --dlp-config standard
```

The command stops without changing the service when your container already sets `HTTP_PROXY` or `HTTPS_PROXY` (goproxy cannot chain to another proxy), sets one of the CA variables above (the bundle would drop the CA it names), or reads `NO_PROXY` from a secret.

If the service sends its traffic to named revisions, the new revision gets none until you move traffic to it. The command warns you when this is the case.

## Verify

Send a few requests to the service as you normally would, then check that it is listed with recent traffic:

```bash
speedctl get services --search <service>
```

The traffic viewer shows each inbound request with the outbound calls it made.

## Upgrade and remove

Run the install command again to move the sidecars to your speedctl's version or change their settings. It replaces the earlier sidecars instead of adding more. Use `--tag` to pick a different goproxy and forwarder version.

To restore the service as it was before the install:

```bash
speedctl install cloudrun <service> --region <region> --remove
```

This deploys a revision without the sidecars and puts back your container's port and environment variables. The secrets stay, because other services in the project may use them. Delete them with `gcloud secrets delete` when nothing needs them.

## Running replays

Replay a snapshot of the captured traffic against the service's URL with [proxymock](/proxymock/getting-started/quickstart/quickstart-cli.md):

```bash
proxymock cloud pull snapshot <snapshot-id>
proxymock replay --in proxymock --test-against https://<service-url>:443
```

Include `:443`. Cloud Run delivers requests to your container over plain HTTP, so the recording holds port 80, which the public URL does not serve.

Recorded identity tokens expire within an hour, and a redacted one is never valid. For a service that requires authentication, use [Replace credentials](/guides/replay/replace-credentials.md) to send a fresh token in each replay.

## Limits

- End-to-end HTTP/2 (a port named `h2c`) is not supported. The command stops without changing the service.
- Your container's outbound proxy and custom CA settings are not supported, as described in [What changes in your container](#what-changes-in-your-container).
- Your container's outbound calls are captured only when its HTTP client honors `HTTPS_PROXY`. Database connections are not proxied.
- Each instance runs its own goproxy and forwarder, which add 1 CPU and 768 MiB of memory to each instance's limits. Check that your service's limits and quotas allow for them.
- When CPU is allocated only during requests, captured traffic can reach Speedscale late, with the next request or when the instance shuts down. With instance-based billing the forwarder sends it right away.
