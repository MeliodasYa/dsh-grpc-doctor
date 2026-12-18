/**
 * gRPC & Protobuf contract, deadline, channel TLS & message-size scanner (zero deps).
 */
import path from "node:path";

const EXTS = new Set([".proto", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".go"]);

export function isEligibleFile(filePath) {
  const norm = String(filePath || "").toLowerCase();
  if (norm.endsWith(".d.ts") || norm.endsWith(".min.js")) return false;
  return EXTS.has(path.extname(norm));
}

function codeLines(text, ext) {
  let src = String(text || "");
  if (ext !== ".py") src = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  return src.split(/\r?\n/).map((line) => (ext === ".py" ? line.replace(/(^|\s)#.*$/, "$1") : line.replace(/(^|[^:"'`\\])\/\/.*$/, "$1")));
}

export function scanText(rawText, fileLabel = "src/client.ts") {
  const ext = path.extname(String(fileLabel).toLowerCase());
  const rawLines = String(rawText || "").split(/\r?\n/);
  const lines = codeLines(rawText, ext);
  const findings = [];
  const push = (ruleId, severity, i, col, message, fixHint) => {
    findings.push({ ruleId, severity, file: fileLabel, line: i + 1, column: Math.max(1, col + 1), snippet: String(rawLines[i] || "").trim().slice(0, 140), message, fixHint });
  };
  const win = (a, b) => lines.slice(Math.max(0, a), Math.min(lines.length, b + 1)).join("\n");
  const callSlice = (lineIdx, startCol, maxLines = 6) => {
    let depth = 0; let started = false; let out = "";
    const endLine = Math.min(lines.length, lineIdx + maxLines);
    for (let r = lineIdx; r < endLine; r += 1) {
      const chunk = r === lineIdx ? lines[r].slice(startCol) : "\n" + lines[r];
      for (let c = 0; c < chunk.length; c += 1) {
        const ch = chunk[c]; out += ch;
        if (ch === "(") { depth += 1; started = true; }
        else if (ch === ")") { depth -= 1; if (started && depth <= 0) return out; }
      }
    }
    return out;
  };

  if (ext === ".proto") {
    let enumBlock = null;
    let msgBlock = null;
    let depth = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const code = lines[i];
      const raw = rawLines[i];
      const reqM = /\brequired\s+[A-Za-z0-9_.]+\s+\w+\s*=\s*\d+\s*;/.exec(code);
      if (reqM) {
        push("PROTO_REQUIRED_OR_UNRESERVED_FIELD", "HIGH", i, reqM.index,
          "Protobuf `required` fields break backward/forward wire evolution permanently.",
          "Migrate to `proto3` explicit optional fields instead of `required`.");
      }

      const enumStart = /\benum\s+([A-Za-z0-9_]+)\s*\{/.exec(code);
      if (enumStart) enumBlock = { name: enumStart[1], checkedFirst: false, depthAtOpen: depth };

      const msgStart = /\bmessage\s+([A-Za-z0-9_]+)\s*\{/.exec(code);
      if (msgStart) msgBlock = { startLine: i, reserved: [], commentedTags: [], depthAtOpen: depth };

      if (enumBlock && !enumBlock.checkedFirst) {
        const entryM = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(\d+)\s*;/.exec(code);
        if (entryM) {
          enumBlock.checkedFirst = true;
          if (entryM[2] !== "0" || (!entryM[1].endsWith("_UNSPECIFIED") && !entryM[1].endsWith("_UNKNOWN"))) {
            push("PROTO_ENUM_MISSING_ZERO_UNSPECIFIED", "MEDIUM", i, 0,
              `Enum \`${enumBlock.name}\` first value \`${entryM[1]} = ${entryM[2]}\` should be \`..._UNSPECIFIED = 0\` so unset wire fields never default to a live business state.`,
              "Make tag `0` an explicit `<ENUM>_UNSPECIFIED = 0;` sentinel.");
          }
        }
      }

      if (msgBlock) {
        const resM = /\breserved\s+([^;]+);/.exec(code);
        if (resM) {
          for (const part of resM[1].split(",")) {
            const rangeM = /^\s*(\d+)\s+to\s+(\d+)\s*$/.exec(part);
            if (rangeM) msgBlock.reserved.push([Number(rangeM[1]), Number(rangeM[2])]);
            else if (/^\s*\d+\s*$/.test(part)) { const n = Number(part.trim()); msgBlock.reserved.push([n, n]); }
          }
        }
        const commFieldM = /\/\/\s*(?:optional\s+|repeated\s+)?[A-Za-z0-9_.]+\s+(\w+)\s*=\s*(\d+)\s*;/.exec(raw);
        if (commFieldM) msgBlock.commentedTags.push({ i, tag: Number(commFieldM[2]), col: commFieldM.index });
      }

      depth += (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;
      if (enumBlock && depth <= enumBlock.depthAtOpen && /\}/.test(code)) enumBlock = null;
      if (msgBlock && depth <= msgBlock.depthAtOpen && /\}/.test(code)) {
        for (const cf of msgBlock.commentedTags) {
          const isReserved = msgBlock.reserved.some(([a, b]) => cf.tag >= a && cf.tag <= b);
          if (!isReserved) {
            push("PROTO_REQUIRED_OR_UNRESERVED_FIELD", "HIGH", cf.i, cf.col,
              `Commented-out protobuf field tag \`${cf.tag}\` is not listed in \`reserved\`, risking silent wire corruption if reused later.`,
              `Add \`reserved ${cf.tag};\` inside the enclosing message.`);
          }
        }
        msgBlock = null;
      }
    }
    return findings;
  }

  for (let i = 0; i < lines.length; i += 1) {
    const code = lines[i];
    if (!code.trim()) continue;

    // 3. GRPC_INSECURE_PLAINTEXT_CHANNEL
    const insecM = /\b(?:credentials\.createInsecure|grpc\.insecure_channel|insecure\.NewCredentials)\s*\(/.exec(code);
    if (insecM && !/\b(?:localhost|127\.0\.0\.1)\b/.test(win(i - 1, i))) {
      push("GRPC_INSECURE_PLAINTEXT_CHANNEL", "CRITICAL", i, insecM.index,
        "gRPC channel uses plaintext credentials without TLS on a non-loopback target.",
        "Use `grpc.credentials.createSsl()` / `grpc.secure_channel()` in staging and production.");
    }

    // 4. GRPC_CALL_WITHOUT_DEADLINE
    const callM = /\b(?:stub|grpcClient)\.[A-Z]\w*\s*\(/.exec(code);
    if (callM) {
      const slice = callSlice(i, callM.index, 5);
      if (!/\b(?:deadline|timeout|WithTimeout)\b/i.test(slice)) {
        push("GRPC_CALL_WITHOUT_DEADLINE", "HIGH", i, callM.index,
          "gRPC RPC invocation omits a deadline/timeout, allowing hung upstream calls to exhaust worker pools.",
          "Pass `{ deadline: new Date(Date.now() + deadlineMs) }` or `timeout=...` on every RPC call.");
      }
    }

    // 5. GRPC_SERVER_UNBOUNDED_MESSAGE_SIZE
    const srvM = /\bnew\s+grpc\.Server\s*\(|\bgrpc\.(?:aio\.)?server\s*\(/.exec(code);
    if (srvM) {
      const slice = callSlice(i, srvM.index, 6);
      if (!/grpc\.max_receive_message_length|max_receive_message_length/.test(slice)) {
        push("GRPC_SERVER_UNBOUNDED_MESSAGE_SIZE", "MEDIUM", i, srvM.index,
          "gRPC server does not configure `max_receive_message_length`, permitting oversized payload allocations.",
          "Pass `{ 'grpc.max_receive_message_length': maxBytes }` to `new grpc.Server(options)`.");
      }
    }
  }

  return findings;
}
