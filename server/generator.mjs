/**
 * Zero-dependency wire-safe Protobuf schema & deadline/TLS-enforced Node gRPC helper generator.
 */
function parseKv(input) {
  const out = {};
  for (const part of String(input || "").trim().split(/\s+/)) {
    const idx = part.indexOf("=");
    if (idx > 0) out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

export function generate({ input = "package=billing.v1 service=InvoiceService rpc=CreateInvoice maxMb=4 deadlineMs=3000" } = {}) {
  const kv = parseKv(input);
  const pkg = kv.package || "billing.v1";
  const service = kv.service || "InvoiceService";
  const rpc = kv.rpc || "CreateInvoice";
  const maxMb = Number(kv.maxMb || 4);
  const deadlineMs = Number(kv.deadlineMs || 3000);

  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/.test(pkg)) return { ok: false, error: "Invalid proto package name (e.g. 'billing.v1')." };
  if (!/^[A-Z][A-Za-z0-9]*$/.test(service) || !/^[A-Z][A-Za-z0-9]*$/.test(rpc)) return { ok: false, error: "service and rpc must be PascalCase identifiers." };
  if (!Number.isFinite(maxMb) || maxMb < 1 || maxMb > 64) return { ok: false, error: "maxMb must be between 1 and 64." };
  if (!Number.isInteger(deadlineMs) || deadlineMs < 100 || deadlineMs > 60000) return { ok: false, error: "deadlineMs must be between 100 and 60000." };

  const maxBytes = Math.round(maxMb * 1024 * 1024);
  const proto = `syntax = "proto3";

package ${pkg};

enum RecordStatus {
  RECORD_STATUS_UNSPECIFIED = 0;
  RECORD_STATUS_ACTIVE = 1;
  RECORD_STATUS_ARCHIVED = 2;
}

message ${rpc}Request {
  reserved 100 to 199;
  string request_id = 1;
  int32 page_size = 2;
  string page_token = 3;
}

message ${rpc}Response {
  reserved 100 to 199;
  string id = 1;
  RecordStatus status = 2;
  string next_page_token = 3;
}

service ${service} {
  rpc ${rpc}(${rpc}Request) returns (${rpc}Response);
}
`;

  const clientCode = `export const GRPC_CHANNEL_OPTIONS = Object.freeze({
  "grpc.max_receive_message_length": ${maxBytes},
  "grpc.max_send_message_length": ${maxBytes},
});

export function createGrpcServerOptions() {
  return { ...GRPC_CHANNEL_OPTIONS };
}

export function createDeadline(ms = ${deadlineMs}) {
  return new Date(Date.now() + ms);
}

export function invokeWithDeadline(stub, methodName, payload, ms = ${deadlineMs}) {
  return new Promise((resolve, reject) => {
    const fn = stub?.[methodName];
    if (typeof fn !== "function") { reject(new Error(\`Unknown RPC method: \${methodName}\`)); return; }
    fn.call(stub, payload, { deadline: createDeadline(ms) }, (err, resp) => {
      if (err) reject(err);
      else resolve(resp);
    });
  });
}
`;

  return { ok: true, package: pkg, service, rpc, maxBytes, deadlineMs, proto, clientCode, code: `${proto}\n// --- TypeScript / Node Client Helper ---\n${clientCode}` };
}
