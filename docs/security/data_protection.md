---
description: "Ensure data protection with Speedscale by utilizing custom authentication, API keys, and robust access management for secure API testing and traffic replay."
sidebar_position: 3
---

# Data Protection

## Authentication and Access Management

Speedscale maintains a custom authentication service developed in-house. Integration is also offered via "Sign-in with Google" OpenID service. A user's name and email address are shared with Speedscale by both systems. Multi-Factor Authentication is provided by Google's OpenID service.

API Keys are required to access all data in the Speedscale system. Data submission and access is protected by configurable API keys. No data can be sent to Speedscale without a current API Key. Individual API Keys can be rotated and disabled by administrators. API Keys are not shared between customers.

## Protection of Customer Data

Enterprise customers enjoy full data separation at rest and in transit. Data submitted to the Speedscale service is stored in an S3 bucket dedicated to that customer. Customer submitted data is not shared between data centers or data pipelines. All customer submitted data is currently stored in Amazon US data centers.

The data pipeline between the customer and Speedscale is also fully segmented from other customer pipelines to prevent cross-contamination.

Speedscale access to Customer Data is limited to functions with a business requirement. Speedscale has implemented access control for all employees with regular auditing and incident management processes.  Access to customer data by Speedscale employees is restricted using a variety of controls including Multi-Factor Authentication. Speedscale enforces the principle of least privilege and need-to-know for access to Customer Data. Adherence to this principle is audited continuously using 3rd party automated systems.

### Data Loss Prevention

Speedscale can redact sensitive and personally identifiable information found in captured traffic. Redaction happens before traffic leaves the customer network, so the original values are never sent to Speedscale.

A redacted value is replaced with a one-way hash. The same value always produces the same hash, which keeps distinct IDs distinct for replay. For the same reason, a value with only a few possible inputs, such as a PIN or a date of birth, can be guessed by hashing candidate values and comparing. Where that matters, replace the field with a **Constant** instead, which writes the same text for every value. See [Data Loss Prevention](/guides/dlp/) for more details.

## Encryption
Customer submitted data is encrypted when it leaves the customer premises and decrypted by Speedscale.

Connections to Speedscale use TLS 1.2 or TLS 1.3. On TLS 1.3, Speedscale negotiates hybrid post-quantum key exchange based on ML-KEM (NIST FIPS 203) with clients that support it. Sessions that negotiate it are protected against traffic being recorded now and decrypted later by a quantum computer. Current Speedscale agents, the operator and proxymock offer post-quantum key exchange by default. Clients that do not support it, and all TLS 1.2 connections, use classical elliptic-curve key exchange and do not get that protection. Server certificates remain RSA or ECDSA, because public certificate authorities do not yet issue post-quantum certificates.

Data at rest is encrypted using Amazon's S3 default encryption. Backups of data are also encrypted at rest using Amazon's S3 default encryption.

## Monitoring

Speedscale monitors critical infrastructure for security related events using commercial technologies. A responsible disclosure policy is also employed and publicized on the corporate website.
