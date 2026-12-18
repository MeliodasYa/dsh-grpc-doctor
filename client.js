/**
 * dsh-grpc-doctor — Browser UI (Apple HIG gRPC Doctor Workbench, zero external deps).
 */
window.__ModuleLoader__.load({
  id: "dsh-grpc-doctor",
  factory: (require) => {
    const React = require("react");
    const { useState, useEffect, useCallback } = React;
    const h = React.createElement;

    const PANEL_ID = "dsh-grpc-doctor-panel";
    const SIDE_ID = "dsh-grpc-doctor-side";
    const API_BASE = "/dsh-grpc-doctor/api";
    const STYLE_ID = "dsh-grpc-doctor-style";

    const I18N = {
      "en": {
        "filesScanned": "Files",
        "critical": "Critical",
        "liveAlerts": "Live Alerts",
        "scanning": "Auditing...",
        "title": "gRPC Doctor",
        "subtitle": "Enum Zero Gap · Unreserved Tags · Plaintext Channel · No Deadline · Unbounded Server",
        "auditTab": "Contract & RPC",
        "guardTab": "Proto3 & Client Gen",
        "hits": "RPC Risks",
        "scanBtn": "Audit gRPC & Proto",
        "genBtn": "Generate Proto3 + Client",
        "noScan": "Click Audit gRPC & Proto to catch wire-breaking tag reuse, plaintext channels, and hanging RPCs.",
        "cleanMsg": "Protobuf schemas reserve retired tags and gRPC clients enforce TLS and deadlines."
      },
      "zh": {
        "filesScanned": "已扫文件",
        "critical": "高危",
        "liveAlerts": "写入告警",
        "scanning": "正在审计...",
        "title": "gRPC Doctor 微服务契约与超时诊断",
        "subtitle": "枚举缺 0 兜底 · 删字段未保留号 · 非本机明文传输 · 调用无 Deadline · 服务端无限包",
        "auditTab": "契约与调用风险",
        "guardTab": "Proto3 与客户端生成",
        "hits": "RPC 风险",
        "scanBtn": "审计 gRPC / Proto",
        "genBtn": "生成 Proto3 与安全客户端",
        "noScan": "点击「审计 gRPC / Proto」，抓出复用历史字段号错乱、明文凭证和永久挂起 RPC。",
        "cleanMsg": "Protobuf 契约保留字段规范，gRPC 信道已开启 TLS、超时与帧上限！"
      }
    };

    const CSS = `
.gp-root { --gp-bg:#f5f5f7; --gp-surface:#ffffff; --gp-glass:rgba(255,255,255,0.78); --gp-fill:rgba(118,118,128,0.12); --gp-border:rgba(60,60,67,0.12); --gp-text:#1d1d1f; --gp-text-2:rgba(29,29,31,0.68); --gp-blue:#0071e3; --gp-green:#248a3d; --gp-red:#d70015; --gp-red-tint:rgba(255,59,48,0.14); --gp-font:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC",sans-serif; --gp-mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-family:var(--gp-font); color:var(--gp-text); background:var(--gp-bg); height:100%; display:flex; flex-direction:column; overflow:hidden; -webkit-font-smoothing:antialiased; }
html.dark .gp-root,[data-theme="dark"] .gp-root,[data-color-mode="dark"] .gp-root { --gp-bg:#000000; --gp-surface:#1c1c1e; --gp-glass:rgba(28,28,30,0.78); --gp-fill:rgba(118,118,128,0.24); --gp-border:rgba(255,255,255,0.12); --gp-text:#f5f5f7; --gp-text-2:rgba(245,245,247,0.70); --gp-blue:#0a84ff; --gp-green:#30d158; --gp-red:#ff453a; --gp-red-tint:rgba(255,69,58,0.18); }
@media (prefers-color-scheme:dark) { .gp-root { --gp-bg:#000000; --gp-surface:#1c1c1e; --gp-glass:rgba(28,28,30,0.78); --gp-fill:rgba(118,118,128,0.24); --gp-border:rgba(255,255,255,0.12); --gp-text:#f5f5f7; --gp-text-2:rgba(245,245,247,0.70); --gp-blue:#0a84ff; --gp-green:#30d158; --gp-red:#ff453a; --gp-red-tint:rgba(255,69,58,0.18); } }
.gp-num { font-variant-numeric:tabular-nums; }
.gp-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 16px; background:var(--gp-glass); backdrop-filter:blur(20px) saturate(180%); border-bottom:1px solid var(--gp-border); flex-wrap:wrap; }
.gp-seg { display:inline-flex; padding:2px; gap:2px; background:var(--gp-fill); border-radius:10px; }
.gp-seg button { border:0; background:transparent; color:var(--gp-text-2); font-size:12px; font-weight:500; padding:4px 10px; border-radius:8px; cursor:pointer; }
.gp-seg button[aria-selected="true"] { background:var(--gp-surface); color:var(--gp-text); box-shadow:0 1px 3px rgba(0,0,0,0.12); }
.gp-btn { border:0; border-radius:9999px; font-size:12px; font-weight:500; padding:6px 13px; cursor:pointer; background:var(--gp-fill); color:var(--gp-text); }
.gp-btn-primary { background:var(--gp-blue); color:#fff; }
.gp-body { flex:1; overflow-y:auto; padding:14px 16px; display:flex; flex-direction:column; gap:12px; }
.gp-bento { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:10px; }
.gp-card { background:var(--gp-surface); border:1px solid var(--gp-border); border-radius:14px; padding:13px 15px; }
.gp-kpi-label { font-size:11px; color:var(--gp-text-2); font-weight:500; }
.gp-kpi-val { font-size:21px; font-weight:600; letter-spacing:-0.025em; margin-top:3px; }
.gp-pill { display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:9999px; font-size:11px; font-weight:600; border:1px solid var(--gp-border); background:var(--gp-fill); cursor:pointer; }
.gp-badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:9999px; font-size:11px; font-weight:600; }
.gp-area { width:100%; min-height:110px; box-sizing:border-box; background:var(--gp-fill); border:1px solid transparent; border-radius:10px; padding:9px 11px; color:var(--gp-text); font-family:var(--gp-mono); font-size:12px; outline:none; resize:vertical; }
`;

    function ensureStyle() { if (typeof document !== "undefined" && !document.getElementById(STYLE_ID)) { const el = document.createElement("style"); el.id = STYLE_ID; el.textContent = CSS; document.head.appendChild(el); } }
    function GlyphIcon({ size = 18 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
        h("path", { d: "M7 7L3 12L7 17M17 7L21 12L17 17M9 12L15 12M12 9L15 12L12 15" })
      );
    }
    async function apiFetch(route, opts = {}) { const res = await fetch(`${API_BASE}${route}`, { headers: { "Content-Type": "application/json", ...(opts.headers || {}) }, ...opts }); return res.json(); }
    class ErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null }; }
      static getDerivedStateFromError(error) { return { error }; }
      render() { return this.state.error ? h("div", { className: "gp-root", style: { padding: 16 } }, String(this.state.error.message || this.state.error)) : this.props.children; }
    }

    function MainPanel({ defaultLang = "zh" }) {
      const [lang, setLang] = useState(defaultLang);
      const t = I18N[lang] || I18N.en;
      const [tab, setTab] = useState("audit");
      const [state, setState] = useState(null);
      const [scan, setScan] = useState(null);
      const [ifaceIn, setIfaceIn] = useState("package=billing.v1 service=InvoiceService rpc=CreateInvoice maxMb=4 deadlineMs=3000");
      const [gRes, setGRes] = useState(null);
      const [busy, setBusy] = useState(false);

      useEffect(() => { ensureStyle(); }, []);
      const refresh = useCallback(async () => { try { const r = await apiFetch("/state"); if (r?.ok) { setState(r); if (r.lastScan) setScan(r.lastScan); } } catch {} }, []);
      useEffect(() => { refresh(); }, [refresh]);

      async function runScan() { setBusy(true); try { const r = await apiFetch("/scan", { method: "POST", body: JSON.stringify({}) }); if (r?.ok) setScan(r); } finally { setBusy(false); } }
      async function genGuard() { setBusy(true); try { setGRes(await apiFetch("/generate", { method: "POST", body: JSON.stringify({ input: ifaceIn }) })); } finally { setBusy(false); } }

      return h("div", { className: "gp-root" },
        h("div", { className: "gp-bar" },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10 } }, h(GlyphIcon, { size: 19 }),
            h("div", null, h("div", { style: { fontSize: 14, fontWeight: 600, letterSpacing: "-0.02em" } }, t.title), h("div", { style: { fontSize: 11, color: "var(--gp-text-2)" } }, t.subtitle))
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
            h("div", { className: "gp-seg" },
              h("button", { "aria-selected": tab === "audit", onClick: () => setTab("audit") }, t.auditTab),
              h("button", { "aria-selected": tab === "guard", onClick: () => setTab("guard") }, t.guardTab)
            ),
            h("button", { className: "gp-btn", onClick: () => setLang(lang === "zh" ? "en" : "zh") }, lang === "zh" ? "EN" : "中文"),
            h("button", { className: "gp-btn gp-btn-primary", disabled: busy, onClick: runScan }, busy ? t.scanning : t.scanBtn)
          )
        ),
        h("div", { className: "gp-body" },
          h("div", { className: "gp-bento gp-num" },
            h("div", { className: "gp-card" }, h("div", { className: "gp-kpi-label" }, t.filesScanned), h("div", { className: "gp-kpi-val" }, scan?.filesScanned ?? 0)),
            h("div", { className: "gp-card" }, h("div", { className: "gp-kpi-label" }, t.hits), h("div", { className: "gp-kpi-val", style: { color: (scan?.totalFindings || 0) > 0 ? "var(--gp-red)" : "var(--gp-green)" } }, scan?.totalFindings ?? 0)),
            h("div", { className: "gp-card" }, h("div", { className: "gp-kpi-label" }, t.critical), h("div", { className: "gp-kpi-val", style: { color: (scan?.criticalCount || 0) > 0 ? "var(--gp-red)" : "var(--gp-text)" } }, scan?.criticalCount ?? 0)),
            h("div", { className: "gp-card" }, h("div", { className: "gp-kpi-label" }, t.liveAlerts), h("div", { className: "gp-kpi-val" }, state?.liveAlerts?.length ?? 0))
          ),
          tab === "audit" && (!scan ? h("div", { className: "gp-card", style: { color: "var(--gp-text-2)", fontSize: 13 } }, t.noScan)
            : scan.totalFindings === 0 ? h("div", { className: "gp-card", style: { color: "var(--gp-green)", fontSize: 13, fontWeight: 500 } }, t.cleanMsg)
            : h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
                ...scan.findings.slice(0, 60).map((f, idx) => h("div", { key: idx, className: "gp-card" },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                    h("span", { style: { fontFamily: "var(--gp-mono)", fontWeight: 600, fontSize: 12.5 } }, `${f.file}:${f.line}:${f.column}`),
                    h("span", { className: "gp-badge", style: { background: "var(--gp-red-tint)", color: "var(--gp-red)" } }, `${f.severity} · ${f.ruleId}`)
                  ),
                  h("div", { style: { fontSize: 12, color: "var(--gp-text-2)", marginTop: 4 } }, f.message),
                  h("div", { style: { fontSize: 11.5, color: "var(--gp-green)", marginTop: 4 } }, f.fixHint)
                )))),
          tab === "guard" && h("div", { className: "gp-card", style: { display: "flex", flexDirection: "column", gap: 10 } },
            h("textarea", { className: "gp-area", value: ifaceIn, onChange: (e) => setIfaceIn(e.target.value) }),
            h("div", null, h("button", { className: "gp-btn gp-btn-primary", disabled: busy, onClick: genGuard }, t.genBtn)),
            gRes && h("pre", { style: { fontFamily: "var(--gp-mono)", fontSize: 11.5, background: "var(--gp-fill)", padding: "8px 10px", borderRadius: 10, margin: 0, overflowX: "auto" } }, gRes.code || JSON.stringify(gRes, null, 2))
          )
        )
      );
    }

    function HeaderPill({ onClick }) {
      const [scan, setScan] = useState(null);
      useEffect(() => { ensureStyle(); let a = true; const l = async () => { try { const r = await apiFetch("/state"); if (a && r?.ok) setScan(r.lastScan); } catch {} }; l(); const t = setInterval(l, 15000); return () => { a = false; clearInterval(t); }; }, []);
      const c = scan?.totalFindings ?? 0;
      return h("button", { className: "gp-pill gp-num", onClick, title: "Open gRPC Doctor" },
        h("span", { style: { width: 7, height: 7, borderRadius: "50%", background: !scan ? "#8e8e93" : c > 0 ? "#ff3b30" : "#34c759", display: "inline-block" } }),
        h("span", null, scan ? `GRPC · ${c} risks` : "GRPC · Ready")
      );
    }

    function apply(ctx) {
      const lang = String(ctx?.locale?.current || (typeof navigator !== "undefined" ? navigator.language : "zh")).toLowerCase().startsWith("zh") ? "zh" : "en";
      const wrap = () => () => h(ErrorBoundary, null, h(MainPanel, { defaultLang: lang }));
      try {
        ctx.slots?.inject?.("main", function* () { yield ctx.slots.register({ name: "main", key: PANEL_ID }, wrap()); });
        ctx.slots?.inject?.("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: PANEL_ID, order: 96, label: () => "gRPC Doctor" }, () => h(GlyphIcon, { size: 18 })));
      } catch {}
      try {
        ctx.effect?.(() => ctx.sidebarRightTabs?.register?.({
          id: SIDE_ID, kind: SIDE_ID, priority: "extension", title: () => "gRPC Doctor",
          guide: [{ id: "gpguide", order: 86, title: () => "gRPC Doctor", description: () => "gRPC Reliability & Protobuf Wire Auditor" }],
        }), "dsh-grpc-doctor: side tab");
        ctx.slots?.inject?.("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: SIDE_ID }, wrap()));
        ctx.slots?.inject?.("conversation.session.header.utilities", () => ctx.slots.register({ name: "conversation.session.header.utilities", id: "dsh-grpc-doctor-hdr", order: 68 }, () =>
          h(HeaderPill, { onClick: () => ctx.sidebarRight?.open?.({ kind: SIDE_ID }) || ctx.layout?.openPanel?.(PANEL_ID) })
        ));
      } catch {}
    }

    return { apply, inject: ["slots", "locale", "sidebarRightTabs", "sidebarRight", "layout"] };
  },
});
