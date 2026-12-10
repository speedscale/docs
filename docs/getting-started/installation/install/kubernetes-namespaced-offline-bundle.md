---
title: Namespaced Install from an Offline Bundle
sidebar_label: Offline bundle
description: "Install the namespaced Speedscale stack in a network with no route to public registries: verify the signed offline bundle, load its images into your registry, and install its chart."
sidebar_position: 1.8
---

# Namespaced Install from an Offline Bundle

A network with no route to gcr.io or Docker Hub cannot pull Speedscale images. The offline bundle carries everything the [namespaced install](./kubernetes-namespaced.md) needs for one release in one directory. You check it inside your network and load it into your own registry, and the cluster never pulls from a public registry.

## Release lines and end of support

Offline bundles come from long-term release lines, not from the continuous build. Each line is named for the year and order it was cut, for example `2026.1`. Its releases are tagged with the release the line started from and a counter, for example `v2.5.1553-lts.2`. A fix reaches the line you run as a new release on that line, in a new bundle.

Every line has an end-of-support date, and every binary on the line carries it. `proxymock version` and `proxymock bundle verify` show the line and its date. After the date, proxymock prints a warning on every run, and the forwarder logs one once a day. Nothing stops working. How long Speedscale fixes a line is set in your contract.

## What the bundle holds

| Path | Contents |
|---|---|
| `images/` | Every image the namespaced install and its replays pull, as an OCI image layout |
| `charts/speedscale-namespaced-<release>.tgz` | The namespaced chart, pinned to the bundle's release |
| `bin/` | proxymock for each supported platform |
| `sbom/` | A CycloneDX bill of materials for each image and platform |
| `scans/` | A Trivy vulnerability report for each image and platform, when the bundle includes them |
| `bundle-manifest.json` | The release, platforms, images, and a SHA-256 checksum for every other file |
| `bundle-manifest.json.sig` | An Ed25519 signature over the manifest |
| `SHA256SUMS` | The same checksums in `sha256sum -c` format |

The images are:

- the components that run all the time: `forwarder`, `inspector` and `operator`;
- the components a replay starts: `generator`, `responder`, `collector`, `goproxy` and `redis`;
- the images some replays need: `coredns`, for replays that override DNS, and `amazoncorretto`, for `tls.createJKS`.

`nettap` is not in the bundle, because only the classic operator install uses it.

## Verify the bundle

The bundle arrives as `speedscale-airgap-<release>.tar` with a `.sha256` file next to it. Check the archive and unpack it:

```bash
sha256sum -c speedscale-airgap-<release>.tar.sha256
tar -xf speedscale-airgap-<release>.tar
```

Then run `proxymock bundle verify` on a machine inside your network. It contacts nothing outside that machine and needs no license or API key.

```bash
proxymock bundle verify ./speedscale-airgap-<release>
```

It checks that:

- the manifest's signature verifies against a Speedscale key built into proxymock;
- every file the manifest lists is present, with the listed size and checksum;
- no file was added;
- every listed image is in the image layout.

It reports every problem it finds, not only the first, and exits non-zero if there is any.

To check the files without proxymock, for example on a review workstation, use the checksum list:

```bash
cd speedscale-airgap-<release>
sha256sum -c SHA256SUMS
```

`SHA256SUMS` proves the files match each other, not where they came from. Only the signature check proves the bundle came from Speedscale.

## Load the images into your registry

`proxymock bundle load` verifies the bundle again, then pushes each image to your registry under its own name and tag. It uses the registry credentials in your Docker config.

```bash
proxymock bundle load ./speedscale-airgap-<release> \
  --registry registry.example.internal/speedscale
```

Add `--insecure` only for a registry that serves plain HTTP.

## Install the chart

Install the chart from the bundle's `charts/` directory. Set `image.registry` to the value you passed to `--registry`, and change nothing else about images:

```bash
helm upgrade --install speedscale \
  ./speedscale-airgap-<release>/charts/speedscale-namespaced-<release>.tgz \
  --namespace <your-namespace> \
  -f <your-values>.yaml \
  --set image.registry=registry.example.internal/speedscale
```

Every Speedscale image then comes from your registry, including the images the replay coordinator pulls at replay time. With an air-gap license installed, so does the CoreDNS sidecar a replay adds when it overrides DNS. Without one, CoreDNS still comes from Docker Hub. Don't set `image.registry` or `image.tag` in your values file: the chart's tags already match the bundle's release.

If your registry needs credentials to pull, set `image.pullSecrets` to an existing pull Secret in the namespace, for example `[{name: my-regcred}]`. The Docker credentials `proxymock bundle load` uses only authenticate the push; the cluster needs its own.

The chart renders no `Namespace` object, so create the namespace before you install, as for any [namespaced install](./kubernetes-namespaced.md). The bundle's chart sets images at the top level (`image.registry`), not under `namespaced.` as the public `speedscale-operator` chart does.

## Check that nothing came from outside

After the install and a first replay, list the images that pods in the namespace pulled:

```bash
kubectl get events -n <your-namespace> \
  --field-selector reason=Pulled -o custom-columns=MESSAGE:.message
```

Every Speedscale image should name your registry. If a replay pod is stuck in `ImagePullBackOff`, `kubectl describe pod` names the image it tried to pull.
