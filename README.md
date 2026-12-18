# dsh-grpc-doctor

Zero-token gRPC & Protobuf contract auditor for .proto, JS/TS, Python and Go: flags enums missing 0 UNSPECIFIED defaults, deprecated proto2 required fields or commented-out fields lacking reserved tag guards, plaintext non-localhost channels, RPC calls without deadlines, and unbounded gRPC server frames, plus a proto3 & deadline client generator.

Built for **DeepSeek Harness (`dsh`)**: zero npm dependencies, zero LLM tokens, owner-only API routes.

## Agent tools

- `grpc_doctor_scan`: Scan .proto, JS/TS, Python and Go files for enum zero-value gaps, required/unreserved fields, plaintext channels, deadline-less RPCs, and unbounded gRPC servers.
- `grpc_doctor_generate_proto`: Generate a wire-safe proto3 schema and TLS/deadline-enforced Node gRPC helper from 'package=billing.v1 service=InvoiceService rpc=CreateInvoice maxMb=4 deadlineMs=3000'.

## Develop

```bash
npm run check
```

## License

MIT
