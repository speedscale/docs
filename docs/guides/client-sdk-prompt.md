---
sidebar_position: 42
title: Client SDK Prompt
description: "Generate a prompt from a Speedscale snapshot that describes each API host, so a coding agent can write a client for it."
---

# Client SDK Prompt

A client SDK prompt describes the APIs in a snapshot, one host at a time, so a coding agent such as Claude Code, OpenAI Codex, GitHub Copilot, Google Antigravity, Amazon Kiro or Cursor can write a client from real traffic: the endpoints, their parameters, example requests and responses, and status codes.

## Generate a prompt

1. Open a snapshot, open its **More actions** menu and select **Use with coding agent**.
2. Under **Client SDK prompt**, choose the **Language** of the client you want, or **Language-agnostic**.
3. Choose the **Traffic direction**: **Inbound, your app's API** describes the API your app exposes, and **Outbound, third-party dependencies** describes the APIs your app calls.
4. Optionally list hosts under **Only these hosts** or **Skip these hosts**, separated by commas or spaces.
5. Click **Generate**.

Each host gets a card with the prompt. **Copy** copies it exactly, and **Download .md** saves it as `prompt-<host>.md`. **Caveats from analysis** lists anything the prompt could not describe with confidence.

## Same prompt as proxymock

The prompt is the same markdown, byte for byte, that the **Client SDK** page in `proxymock web` generates for the same snapshot after `proxymock cloud pull snapshot`, so a prompt made in the dashboard and one made on a laptop agree. The examples come from recorded traffic, so check a prompt before you share it outside your team.

A snapshot is read up to its first 10,000 requests; the caveats say so when it is larger.
