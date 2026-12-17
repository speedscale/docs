---
title: "GCP"
description: "Integrate Speedscale with Google Cloud Platform's GKE to optimize API testing and traffic replay while adhering to Autopilot's strict security policies"
sidebar_position: 4
---

# GCP

Use the install guide for your Google Kubernetes Engine (GKE) mode.

- **GKE Standard.** Follow the [standard operator install guide](/getting-started/installation/install/kubernetes-operator) and check the [eBPF system requirements](/reference/ebpf-traffic-collection#system-requirements) for your nodes and workload.
- **GKE Autopilot.** For eBPF capture, the [Autopilot install guide](/getting-started/installation/install/gke-autopilot) requires GKE `1.35.0-gke.0` or later and a customer-owned WorkloadAllowlist. The guide also covers the legacy dual-proxy sidecar path.
- **Sandboxed applications.** Check the [GKE sandbox capture guidance](/getting-started/installation/install/gke-autopilot#capture-for-sandboxed-workloads) before selecting a capture method.
