---
title: Data and Privacy
description: "Ensure data security and privacy with proxymock, which handles your data responsibly and complies with strict best practices during API testing."
sidebar_position: 11
---

# Data and Privacy

We take data security and privacy seriously. **proxymock** is designed to handle your data responsibly, ensuring that all interactions comply with strict security and privacy best practices. Traffic captured by **proxymock** will not be shared with anyone, not even us, unless you explicitly authorize.  Your traffic will **never** be shared with a third party. See the [Speedscale Terms of Service](https://speedscale.com/legal/terms-service/) for more detailed information.

# Telemetry

**proxymock** sends telemetry data to Speedscale to help us improve the product and know what features are important. If you added an API key, it also contacts the Speedscale API to validate the key on each run. Without a key it sends the same telemetry under a random id for the machine, with no name or email address. It does **not** send any information about the specific nature of your traffic (like URLs, ports, content or other sensitive data). If you don't believe us feel free to sniff the traffic (you could do that with **proxymock**) and see for yourself.

## Turn telemetry off

Set `DO_NOT_TRACK=1` to turn telemetry off, with or without an account:

```bash
export DO_NOT_TRACK=1
```

## Counts in your tenant's admin digest

When you run **proxymock** while signed in to a Speedscale tenant, your runs may be counted in that tenant's [weekly admin digest](../../reference/weekly-digest.md).

The digest shows counts only, such as how many developers ran **proxymock** last week and how many of them ran it through a coding agent.

It never shows names, and it never shows what was run.

Runs made while not signed in to a tenant are not counted.
