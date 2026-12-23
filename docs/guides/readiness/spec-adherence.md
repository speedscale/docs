---
title: Spec adherence
description: "The Spec adherence readiness family checks every replayed HTTP or gRPC call against the OpenAPI document or protobuf schema attached to the service and grades the share that conforms."
sidebar_position: 3
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# Spec Adherence

Spec adherence grades how well the replayed traffic matches the service's own API contract.

Every replayed inbound call is checked against the contract attached to the service: an OpenAPI document for HTTP APIs, or a protobuf schema for gRPC APIs. The family's measure is the share of checked calls that conform.

The default role is Off; switch it on in the [test config](./test-config-settings.md) once a spec is attached.

## Catch an OpenAPI contract break

Follow a response type mismatch from the saved response to the schema and the Readiness finding.

<video controls playsInline preload="none" aria-label="Catch an OpenAPI contract break" style={{width: '100%', maxWidth: 800, aspectRatio: '16 / 9'}}>
  <source src={useBaseUrl('/videos/guides/speedscale-catch-openapi-contract-break.mp4')} type="video/mp4" />
  <track kind="captions" src={useBaseUrl('/videos/guides/speedscale-catch-openapi-contract-break.en.vtt')} srcLang="en" label="English" />
  <a href={useBaseUrl('/videos/guides/speedscale-catch-openapi-contract-break.mp4')}>Download the video</a>
</video>

## Attaching a spec

The spec belongs to the service, not to a test config, because one test config can replay several services.

Open the service page and use the **Contract** section above Endpoints.

![The Contract section of a service page: the attached OpenAPI document, where it came from, its hash, and the Download, Replace and Remove actions](./readiness-contract.png)

An admin can attach a contract, replace it, download it or remove it. The file must be 3 MiB or smaller and one of these:

- An OpenAPI 3.x document: `.yaml`, `.yml` or `.json`. A document that is not valid OpenAPI 3.x is refused.
- A protobuf schema: a `.proto` file, a `.zip` of `.proto` files with the files they import, or a compiled descriptor set (`.binpb`, `.pb`, `.protoset` or `.desc`, from `buf build -o` or `protoc --include_imports --descriptor_set_out`). A schema that does not compile is refused with the compiler's file and line. A lone `.proto` file can only import the well-known `google/protobuf` files, so a schema with other imports has to be a zip or a descriptor set.

A protobuf schema is stored compiled, as a descriptor set, so its hash is the same however it was uploaded, and **Download** returns that descriptor set. It also gives the service's gRPC traffic its field names in the traffic viewer; see [Read protobuf bodies with your schemas](../capture/protobuf-schemas.md).

GraphQL contracts are not checked yet; the upload is refused with "GraphQL is not checked yet; attach an OpenAPI 3.x document or a protobuf schema".

Replays analyzed from then on grade against the new document.

Reports already graded keep their grade, and every stored version stays available under its hash.

A spec pushed with a snapshot by proxymock shows as version 0 with the snapshot it came from.

Pushing a snapshot with `proxymock cloud push snapshot --spec <file> --workload <service>` attaches an OpenAPI document to the service itself, so it replaces the current contract for every later replay of that service, not only for that snapshot. A protobuf schema is attached from the service page.

### In proxymock web

A local replay grades Spec adherence against the OpenAPI contract in the workspace, at `proxymock/applications/<workload>.openapi.yaml`. The **API Contracts** page in proxymock web lists those contracts and attaches or removes one: choose the workload and an OpenAPI 3 document (`.yaml`, `.yml` or `.json`, up to 3 MB). A document the validator cannot read is refused, and the workload's current contract stays.

Under **Check traffic against a contract**, pick a contract and a recording or a replay, then click **Check**. Each inbound request and response is held to the contract, as `proxymock validate` holds it: the page counts the conformant calls, the violating ones and those without a route in the contract, and lists each call outside the contract with what differs.

## What counts as conforming

Under an OpenAPI document, a call conforms when all four checks hold: its method and path match an operation in the spec, its status code is documented for that operation, its request validates against the operation's request schema and its response validates against the response schema.

Standard OpenAPI semantics apply, so extra response fields are allowed, and the spec's server base paths are stripped before matching.

Security requirements in the spec are not checked.

gRPC calls under an OpenAPI document and calls with no response are skipped and are not in the checked count.

Under a protobuf schema, a gRPC call conforms when the schema declares its method (`/package.Service/Method`) and every response message matches the method's response type: each field has the wire type its declared type uses, every enum value is one the enum declares, and the message has no field number the type does not declare. A call that ended with a non-OK gRPC status conforms, because any RPC may fail with any status. These are the same rules `proxymock validate` applies to a `.proto`. Calls that are not gRPC are skipped.

## When the family is n/a

| Sentence on the report | Cause |
|---|---|
| "No spec attached to `<service>`. Attach an OpenAPI document to the service to grade Spec adherence." | The service has no contract. The tile reads "no spec attached" and links to the service's Contract section. |
| "The attached spec could not be used (`<service>`: `<error>`)." | The document could not be loaded or has an unsupported format. |
| "No replayed HTTP call could be checked against the spec (N calls the spec cannot speak to were left out)." | Every call was skipped. |

## Findings and check ids

| Check id | Meaning | Field path |
|---|---|---|
| `undocumented_endpoint` | The method and path are not in the spec. | Empty |
| `undocumented_status` | The operation exists but the spec does not list the status the service returned. | The status code |
| `type_mismatch` | A field has the wrong type, for example "GET /v2/orders/\{id\} returns total as a string; the spec says number." | The field, or the sorted fields |
| `missing_required_field` | A required field is absent from the response, or the request was sent without it. | The missing fields |
| `response_schema` | The response fails the schema for another reason; the detail quotes it. | The field |
| `request_schema` | The request fails the schema. Request-side paths start with `request.body.`, `request.query.`, `request.path.`, `request.header.` or `request.cookie.`. | The field |

The endpoint pattern of a finding is the spec's own path template when the call matched an operation.

The family detail groups the open findings by who has to act.

**Fix in code** holds type mismatches, missing required fields and response schema failures on the response side: the service does not return what the spec promises.

**Update the spec** holds undocumented endpoints, undocumented statuses and request-side findings: the service receives traffic the spec does not describe.

**Accepted** holds the findings an [acceptance](./acceptances.md) covers; accepting a finding counts its calls as conforming.

![Spec adherence findings grouped under Fix in code and Update the spec, each with its check, its count and whether it is new since the previous report](./readiness-spec-findings.png)

## What the detail shows

The headline reads like "97.5% conform; B at >= 97%. The floor is B at 97%."

The detail sentence is "N of M replayed calls conform to `<spec>`: X hit an undocumented endpoint, Y returned an undocumented status, Z failed a schema check."

![The Checks table: pairs checked, conforming, skipped and failing each check, with the change since the previous graded report](./readiness-spec-checks.png)

A **Checks** table lists the pair counts behind the measure: pairs checked, conforming, skipped, with valid requests, with valid responses, on an undocumented endpoint, with an undocumented status, with a schema violation, the distinct undocumented endpoints and statuses, and the operations the spec documents against the ones the replay exercised.

Each row shows the change since the previous graded report, judged on the share of pairs checked.

A **Graded against** table names the contract each service was checked with: filename, version (or **proxymock push** for a spec pushed with a snapshot), hash and upload date.

Findings are marked "new since report X" or "also on report X" by comparing with the previous graded report's findings.

## What moves the letter

The detail ends with up to two cumulative steps, each taking the highest-count open findings out of the measure.

A step reads like "GET /v2/orders/\{id\} returns total as a string; the spec says number. That fails 184 calls; conformance 91% to 97%." followed by the letter it buys and whether it clears the floor.

![What moves the letter with two steps: the first takes the letter from F to D, and the second raises the measure but is marked Stays D because it does not reach the next rung](./readiness-spec-moves.png)

Accepted findings are already out of the measure and never appear in a step.

The Requests action opens the Accuracy tab, where the replayed calls the spec was checked against are listed.
