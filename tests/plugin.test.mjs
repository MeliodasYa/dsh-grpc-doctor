import assert from "node:assert/strict";
import test from "node:test";
import { apply as applyPlugin } from "../index.mjs";
import { generate } from "../server/generator.mjs";
import { scanText } from "../server/scanner.mjs";

test("Catches enum zero gaps, required/unreserved proto tags, plaintext channels, deadline-less RPCs & unbounded servers", () => {
  const dirtyProto = `
syntax = "proto3";
enum State {
  ACTIVE = 1;
}
message Order {
  required string id = 1;
  // string legacy_code = 4;
}
`;
  const dirtyClient = `
const ch = new InvoiceServiceClient("api.internal:443", grpc.credentials.createInsecure());
const srv = new grpc.Server();
function run(stub) {
  return stub.CreateInvoice({ id: "1" }, (err, res) => {});
}
`;
  const rules = new Set([
    ...scanText(dirtyProto, "proto/order.proto").map((f) => f.ruleId),
    ...scanText(dirtyClient, "src/client.ts").map((f) => f.ruleId),
  ]);
  for (const r of [
    "PROTO_ENUM_MISSING_ZERO_UNSPECIFIED",
    "PROTO_REQUIRED_OR_UNRESERVED_FIELD",
    "GRPC_INSECURE_PLAINTEXT_CHANNEL",
    "GRPC_SERVER_UNBOUNDED_MESSAGE_SIZE",
    "GRPC_CALL_WITHOUT_DEADLINE",
  ]) {
    assert.ok(rules.has(r), r);
  }
});

test("Generates wire-safe proto3 schema & deadline-enforced client helper cleanly", () => {
  assert.equal(generate({ input: "package=INVALID" }).ok, false);
  const res = generate({ input: "package=billing.v1 service=InvoiceService rpc=CreateInvoice maxMb=4 deadlineMs=3000" });
  assert.equal(res.ok, true);
  assert.equal(scanText(res.proto, "service.proto").length, 0);
  assert.equal(scanText(res.clientCode, "client.ts").length, 0);
  assert.match(res.proto, /RECORD_STATUS_UNSPECIFIED = 0;/);
  assert.match(res.proto, /reserved 100 to 199;/);
  assert.match(res.clientCode, /"grpc\.max_receive_message_length": 4194304/);
});

test("Cordis plugin registration enforces ownerAdmission 403/200", async () => {
  const routes = []; const tools = [];
  applyPlugin({
    inject(deps, fn) {
      if (deps.includes("tools")) fn({ tools: { register: (t) => tools.push(t) } });
      if (deps.includes("webServer")) fn({ connection: { admit: () => ({ peer: { principal: { kind: "owner" } } }) }, webServer: { register: (r) => routes.push(r) } });
    },
  });
  assert.equal(tools.length, 2);
  let status = 0;
  const res = { headersSent: false, writeHead(s) { status = s; }, end() {} };
  await routes[0].handler({ url: "/dsh-grpc-doctor/api/state", method: "GET" }, res, { principal: { kind: "guest" } });
  assert.equal(status, 403);
  await routes[0].handler({ url: "/dsh-grpc-doctor/api/state", method: "GET" }, res, { principal: { kind: "owner" } });
  assert.equal(status, 200);
});
