---
title: Read protobuf bodies with your schemas
description: "Upload .proto files or descriptor sets to Speedscale so recorded gRPC and protobuf traffic shows real field and enum names in the dashboard, and snapshots keep the schemas they were taken with."
sidebar_position: 4.5
---

# Read protobuf bodies with your schemas

Speedscale shows a recorded protobuf or gRPC body without any schema, by field number, in the [Protoscope and Wire JSON views](./bodies.md#grpc). Give it the schema and the same body reads with your names:

```json
{
  "account_id": "acct-1001",
  "amount": 50.5,
  "decision": "DECISION_APPROVE"
}
```

Schemas are applied when a body is shown, so adding one names traffic recorded before it. Nothing in your recordings changes, and transforms keep working on the Wire JSON form.

## Public APIs need no upload

Speedscale has the schemas of public gRPC APIs built in, so their calls read with real names without any upload:

- **Google APIs**: every API in [googleapis](https://github.com/googleapis/googleapis), including Pub/Sub, Spanner, Firestore, Bigtable, Cloud Storage, Cloud Logging, Vertex AI, Gemini and Google Ads.
- **gRPC**: the [grpc-proto](https://github.com/grpc/grpc-proto) services, such as health checking and server reflection.
- **OpenTelemetry**: the [OTLP](https://github.com/open-telemetry/opentelemetry-proto) trace, metric and log export services, when an app exports over gRPC. OTLP over HTTP (`POST /v1/traces` and the like) carries no method name, so its bodies show in Protoscope only.

A schema you upload always wins over a built-in one that declares the same type. The built-in schemas only name traffic in the views; they never grade [Spec adherence](../readiness/spec-adherence.md), which uses the service's own contract.

### OpenTelemetry exports are filtered out by default

The `standard` filter rule the forwarder applies by default drops telemetry traffic before it leaves your cluster, OpenTelemetry exports included, so it does not crowd out your app's own calls. To capture an app's OTLP exports, apply a copy of the rule without those clauses:

1. Download the `standard` rule: `speedctl pull filter standard`. It is saved to `~/.speedscale/data/filters/standard.json`.
2. Copy its query string and remove `location CONTAINS "/opentelemetry.proto"`, which drops OTLP over gRPC. To keep OTLP traces sent over HTTP too, also remove `location CONTAINS "/v1/trace"`. OTLP metrics and logs over HTTP are not filtered.
3. Create the copy under a new name: `speedctl put filter --id standard-with-otlp --query-string '<the edited query>'`. The `standard` rule itself cannot be changed.
4. Apply it to the cluster: `speedctl infra operator patch --cluster <cluster> --filter-rule standard-with-otlp`.

The rule applies to the whole cluster, so every workload's exports are captured from then on. See [Creating traffic filters](../creating-filters.md) for more on filter rules. proxymock records OTLP exports without any filter.

## Where a schema goes

There are two places, depending on who owns the API:

- **The service's contract**, for the gRPC API a service serves. Open the service page and use the **Contract** section. The contract also grades [Spec adherence](../readiness/spec-adherence.md) for that service's replays.
- **The protobuf schema library**, for APIs a service calls but does not own, such as a partner's gRPC API or another team's service. Open **Settings** and the **Protobuf schemas** tab. Every service's traffic can use a library schema.

Both accept the same files, 3 MiB or smaller:

- A `.proto` file. It can import the well-known `google/protobuf` files and the built-in ones, such as `google/api/annotations.proto` and `google/rpc/status.proto`, but no other file.
- A `.zip` of `.proto` files, laid out the way your imports name them, so `acme/orders/v1/orders.proto` can import `acme/common/v1/money.proto`.
- A compiled descriptor set: `.binpb`, `.pb`, `.protoset` or `.desc`, from `buf build -o` or `protoc --include_imports --descriptor_set_out`. It must include the files it imports, apart from the well-known and built-in ones.

A schema that does not compile is refused with the compiler's file and line. Uploading a library schema under a name that already exists replaces it. Only admins can upload, replace or remove schemas; everyone can see them.

## Upload a schema

1. Build one file from your `.proto` files. A single `.proto` that imports only the well-known and built-in files can be uploaded as it is. When your files import each other, compile them into a descriptor set with `protoc`, passing `-I` for each directory your imports are written relative to:

   ```bash
   protoc -I proto -I third_party --include_imports \
     --descriptor_set_out=orders.protoset \
     acme/orders/v1/orders.proto
   ```

   Name the file that declares the service; `--include_imports` adds every file it imports. In a buf module, `buf build -o orders.binpb` does the same.

2. Upload it where it belongs:
   - For the API the service serves, open the service's page and find **Contract** above Endpoints. Click **Attach a spec**, or **Replace** when the service already has one, and choose the file. The section then shows the file name, Protocol buffers, the version and the schema's sha256.
   - For an API the service calls, open **Settings** and the **Protobuf schemas** tab. Enter a **Name**, which defaults to the file name, and click **Upload a schema**. The table lists the schema with the gRPC services and packages it declares.

3. Open a recorded call to the API and the request or response **Body** tab. The body opens in the Named view, with a badge naming the message type and where its schema came from, such as the gRPC method it matched. Traffic recorded before the upload reads the same way.

   If the body still opens in Protoscope, the note above it gives the reason. "No schema declares the gRPC method" means the package or service in the schema differs from the one in the request path, `/package.Service/Method`.

4. When the `.proto` files change, build the file again and replace the schema. Snapshots taken before keep the schema they were taken with.

## How a body finds its schema

A body resolves to a message type by the first rule that matches:

1. **gRPC and gRPC-Web calls** resolve by the method in the request path, `/package.Service/Method`. The request uses the method's input type and the response its output type. Every message of a stream uses the same type.
2. **Bare protobuf bodies**, sent with a content type such as `application/x-protobuf`, resolve when the Content-Type names the message: `application/x-protobuf; proto=acme.orders.v1.Order`.

The service's own contract is searched first, then the library, then the built-in schemas. If more than one defines the same message, the first wins.

## Read named bodies

In the request and response **Body** tab, a protobuf body opens in the **Named** view when a schema matches: JSON with the `.proto` field names, enum value names and readable numbers. A stream shows one object per message, in an array. **Protoscope** shows the exact wire data with the field names as comments, and **Wire JSON** is the stored form that transforms change. You can [modify a field](./bodies.md#modify-a-grpc-field) from any of the three.

A badge above the body shows the message type, the schema it came from and the schema's hash. Hover it to see whether it came from the service's contract, the library or the built-in schemas, the gRPC method that matched it, and whether a snapshot pinned it. A built-in schema is named by its family of files, such as `google/pubsub`.

When no schema matches, the body opens in Protoscope with the reason, for example "No schema: no schema declares the gRPC method /billing.v1.Billing/Charge", and a link to the Protobuf schemas tab.

The same views are in traffic, snapshots, replay reports and request comparisons. Where two bodies are side by side, such as recorded and replayed, both always use the same view:

- **Named** and **Protoscope** mark every difference in the text. In a replay report, use **Wire JSON** to see which differences the assertions ignore.
- If only one side has a matching schema, both show in Protoscope.
- When a transform changed a body, the changes show in Wire JSON.

## When the schema does not match the traffic

A schema older or newer than the service that sent the traffic can disagree with it: a field the schema does not declare, or one it declares with another type. The Named view cannot show those fields, so it leaves them out and lists them above the body:

```
2 fields did not match fraud.v1.CheckResponse and are left out here. Protoscope shows every byte.
  $.score: type mismatch, expected string, got fixed64
  $: undocumented field number 3 (not in fraud.v1.CheckResponse), got length-delimited ("OK")
```

Switch to Protoscope to see every field as it was sent.

## Snapshots keep their schemas

A snapshot records the library schemas in effect when it was taken, and the service contract it was taken with, by hash. Its traffic, and the reports that replay it, keep rendering with those schemas after someone replaces or removes them. Live traffic always uses the current schemas. Removing a library schema keeps its stored copy, so pinned snapshots never lose it.

A snapshot also records the version of the built-in schemas. The first time its traffic is read with a built-in schema, Speedscale keeps a copy of that schema with your other schemas, so a later release that updates the built-in schemas does not change how the snapshot reads. A snapshot whose traffic was never opened before such a release reads with the current built-in schemas, and its badge does not say pinned.

To work with the same schemas locally, put the `.proto` files in your proxymock workspace; see [Read gRPC bodies with your .proto](../../proxymock/grpc/name-fields-with-your-proto.md).
