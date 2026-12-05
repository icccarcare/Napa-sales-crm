import { useState, useEffect, useRef, useMemo, useCallback, memo } from "react";
import printLogo from "./assets/printLogo";
import { loadVisitItems, saveVisitItem, updateVisit, deleteVisit, finishVisit, totals } from "./visitsDb";
import { NAVY, RED, YELLOW, PANEL, BODY, GOLD_LIGHT, GREEN, GREEN_LIGHT, GRAY, LINE, FONT, fmtDate, fmtTime, fmtDuration, minutesBetween, Header, BigButton, Chip, ErrorBox, searchStyle, column } from "./ui";

const REORDER_EMAIL = "pilotpointautoparts@gmail.com";
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function Visit({ visit: initial, customer, onBack, onHome, onCustomerChange }) {
  const [visit, setVisit] = useState(initial);
  const [rows, setRows] = useState(null); // item_id -> saved visit row
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(initial.status === "counting" ? "count" : "pick");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [pickDesc, setPickDesc] = useState(true); // high POS first
  const [saving, setSaving] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const rowsRef = useRef({});
  const timers = useRef({});
  const pending = useRef({});
  const inFlight = useRef(new Set());

  // Parts in shelf (POS schematic) order: a saved POS number if set, otherwise list position
  const parts = useMemo(() => (customer.inventory || [])
    .map((p, i) => ({ ...p, pos: parseInt(p.pos) || i + 1 }))
    .sort((a, b) => a.pos - b.pos), [customer.inventory]);
  const partById = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const categories = useMemo(() => ["All", ...new Set(parts.map((p) => p.category))], [parts]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await loadVisitItems(initial.id);
      rowsRef.current = Object.fromEntries(data.map((r) => [r.item_id, r]));
      setRows(rowsRef.current);
    } catch (e) { setError(e); }
  }, [initial.id]);
  useEffect(() => { load(); window.scrollTo(0, 0); }, [load]);

  const write = useCallback((id) => {
    clearTimeout(timers.current[id]);
    const row = pending.current[id];
    if (!row) return;
    delete pending.current[id];
    setSaving((n) => n + 1);
    const job = saveVisitItem(row)
      .catch((e) => { pending.current[id] = pending.current[id] || row; setError(e); throw e; })
      .finally(() => { inFlight.current.delete(job); setSaving((n) => n - 1); });
    inFlight.current.add(job);
    job.catch(() => {});
  }, []);

  // Send anything still waiting (used before finishing or leaving)
  const flush = useCallback(async () => {
    Object.keys(pending.current).forEach(write);
    await Promise.all([...inFlight.current]);
  }, [write]);
  useEffect(() => () => { flush().catch(() => {}); }, [flush]);

  const change = useCallback((id, patch) => {
    const part = partById.get(id);
    const prev = rowsRef.current[id];
    const next = {
      visit_id: initial.id, item_id: id, on_hand: null, need: 0, picked: false, ...prev,
      part_num: part?.partNum ?? prev?.part_num, description: part?.description ?? prev?.description,
      category: part?.category ?? prev?.category, pos: part?.pos ?? prev?.pos, min_stock: part?.parLevel ?? prev?.min_stock,
      ...patch,
    };
    // Typing On Hand fills in NEED automatically; +/- can still adjust it
    if ("on_hand" in patch) next.need = patch.on_hand == null ? 0 : Math.max(0, (next.min_stock || 0) - patch.on_hand);
    if ("on_hand" in patch || "need" in patch) { if (next.need !== prev?.need) next.picked = false; }
    rowsRef.current = { ...rowsRef.current, [id]: next };
    setRows(rowsRef.current);
    pending.current[id] = next;
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => write(id), 400);
  }, [initial.id, partById, write]);

  const list = Object.values(rows || {});
  const t = totals(list);
  const term = q.trim().toLowerCase();
  const matches = (pos, ...text) => !term || String(pos) === term || text.join(" ").toLowerCase().includes(term);
  const countList = parts.filter((p) => (cat === "All" || p.category === cat) && matches(p.pos, p.partNum, p.description));
  const needList = list.filter((r) => r.need > 0).sort((a, b) => (pickDesc ? b.pos - a.pos : a.pos - b.pos));
  const pickList = needList.filter((r) => matches(r.pos, r.part_num, r.description));

  const goPick = async () => {
    setMode("pick"); setQ(""); window.scrollTo(0, 0);
    if (visit.status === "counting") {
      try { setVisit(await updateVisit(visit.id, { status: "picking" })); } catch (e) { setError(e); }
    }
  };

  const finish = async (notes) => {
    try {
      await flush();
      const result = await finishVisit({ visit, customer, notes, items: Object.values(rowsRef.current) });
      onCustomerChange(result.customer);
      onBack();
    } catch (e) { setError(e); setFinishing(false); }
  };

  // Save anything pending before leaving by the back arrow or the logo
  const leave = async (go) => {
    try { await flush(); go(); }
    catch { if (window.confirm("Some counts did not save. Leave anyway?")) go(); }
  };

  const discard = async () => {
    if (!window.confirm("Discard this visit? Its counts will be deleted.")) return;
    try {
      Object.values(timers.current).forEach(clearTimeout);
      pending.current = {};
      await deleteVisit(visit.id);
      onBack();
    } catch (e) { setError(e); }
  };

  const today = fmtDate(visit.visit_date);
  const address = customer.fullAddress || [customer.address, customer.town && `${customer.town}, TX`].filter(Boolean).join(", ");
  const ordered = [...needList].sort((a, b) => a.pos - b.pos);

  const emailReorder = () => {
    const body = ["STOCKING REORDER", "", `Customer: ${customer.name}`, `Address: ${address || "—"}`, `Contact: ${customer.contact || "—"}`, `Phone: ${customer.phone || "—"}`, `Account #: ${customer.acctNum || "—"}`, `Date: ${today}`, "", "Category | Part # | Quantity Needed", "---------------------------------",
      ...ordered.map((r) => `${r.category} | ${r.part_num || "—"} | ${r.need}`), "", `Total: ${t.lines} part numbers, ${t.units} pieces`].join("\n");
    window.location.href = `mailto:${REORDER_EMAIL}?subject=${encodeURIComponent(`Stocking Reorder - ${customer.name} - ${today}`)}&body=${encodeURIComponent(body)}`;
  };

  const printSheet = () => {
    const w = window.open("", "_blank");
    if (!w) return alert("Your browser blocked the print window. Allow pop-ups for this site and tap Print again.");
    w.document.write(`<!DOCTYPE html><html><head><title>Reorder - ${esc(customer.name)}</title><style>body{font-family:Arial,sans-serif;padding:24px}h2{color:${NAVY};border-bottom:3px solid ${RED};padding-bottom:8px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #ddd;padding:7px;text-align:left}@media print{button{display:none}}</style></head><body>
      <img src="${printLogo}" alt="Pilot Point Auto Parts NAPA" style="width:300px;max-width:100%"><h2>Stocking Reorder</h2><p><b>${esc(customer.name)}</b><br>${esc(address)}<br>Acct #: ${esc(customer.acctNum || "—")}<br>${esc(today)}</p>
      <table><tr><th>POS</th><th>Category</th><th>Part #</th><th>Description</th><th>Qty Needed</th></tr>${ordered.map((r) => `<tr><td>${r.pos}</td><td>${esc(r.category)}</td><td><b>${esc(r.part_num)}</b></td><td>${esc(r.description)}</td><td><b>${r.need}</b></td></tr>`).join("")}</table>
      <p><button onclick="window.print()">Print / Save as PDF</button></p></body></html>`);
    w.document.close();
  };

  return (
    <div style={{ fontFamily: FONT, background: PANEL, minHeight: "100vh", color: BODY }}>
      <div style={{ ...column, paddingBottom: 100 }}>
        <Header title={customer.name} onBack={() => leave(onBack)} onHome={() => leave(onHome)}
          subtitle={`${fmtDate(visit.visit_date)} · Started ${fmtTime(visit.started_at)}${visit.completed_at ? ` · Ended ${fmtTime(visit.completed_at)}` : ""} · ${saving ? "Saving…" : error ? "Check error" : "Saved"}`} />
        <div style={{ display: "flex", margin: "10px 12px 0", background: "#dfe6f5", borderRadius: 12, padding: 4 }}>
          {[["count", "1. Shelf Count"], ["pick", `2. Pick Sheet${t.lines ? ` (${t.lines})` : ""}`]].map(([k, label]) => (
            <button key={k} onClick={() => (k === "pick" ? goPick() : (setMode(k), setQ("")))} style={{ flex: 1, padding: "11px 6px", border: 0, borderRadius: 9, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", background: mode === k ? NAVY : "transparent", color: mode === k ? "#fff" : NAVY }}>{label}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, padding: "10px 12px 0" }}>
          <Stat label="Items counted" value={t.counted} />
          <Stat label="Units needed" value={t.units} />
          <Stat label="Pulled" value={`${t.pulled}/${t.lines}`} done={t.lines > 0 && t.pulled === t.lines} />
        </div>
        {parts.length > 0 && <div style={{ padding: "10px 12px 0" }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search part # or POS #" style={searchStyle} />
        </div>}
        {mode === "count" && categories.length > 2 && <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "10px 12px 0" }}>
          {categories.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}
        </div>}
        <ErrorBox error={error} onRetry={async () => { setError(null); if (!rows) return load(); Object.keys(pending.current).forEach(write); }} />
        {!rows && !error && <Empty>Loading shelf…</Empty>}

        {rows && mode === "count" && countList.map((p) => (
          <CountRow key={p.id} id={p.id} pos={p.pos} partNum={p.partNum} description={p.description} min={p.parLevel} last={p.currentStock}
            onHand={rows[p.id]?.on_hand ?? null} need={rows[p.id]?.need || 0} onChange={change} />
        ))}
        {rows && mode === "count" && parts.length === 0 && <Empty>No parts on this account, so there is nothing to count. Tap Finish visit to add notes. To add parts, open the account and turn on Stocking Account.</Empty>}

        {rows && mode === "pick" && needList.length === 0 && <Empty>Nothing to pull. Enter NEED quantities on the Shelf Count tab.</Empty>}
        {rows && mode === "pick" && needList.length > 0 && <>
          <div style={{ display: "flex", justifyContent: "flex-end", padding: "10px 12px 0" }}>
            <Chip active onClick={() => setPickDesc((d) => !d)}>{pickDesc ? "POS high → low ⇅" : "POS low → high ⇅"}</Chip>
          </div>
          {pickList.map((r) => <PickRow key={r.item_id} r={r} onToggle={() => change(r.item_id, { picked: !r.picked })} />)}
          <div style={{ display: "flex", gap: 8, padding: "14px 12px 0" }}>
            <BigButton outline color={RED} onClick={emailReorder}>✉️ Email Reorder</BigButton>
            <BigButton outline color={NAVY} onClick={printSheet}>🖨️ Print</BigButton>
          </div>
        </>}
        {rows && visit.status !== "completed" && <div style={{ textAlign: "center", padding: 18 }}>
          <button onClick={discard} style={{ background: "none", border: 0, color: GRAY, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>Discard this visit</button>
        </div>}
      </div>

      {rows && <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 25, background: "#fff", borderTop: `3px solid ${YELLOW}`, padding: "10px 12px calc(env(safe-area-inset-bottom) + 10px)" }}>
        <div style={{ ...column, display: "flex", gap: 8 }}>
          {mode === "count" && parts.length > 0 && <BigButton color={NAVY} onClick={goPick}>Pick Sheet ({t.lines}) →</BigButton>}
          {(mode === "pick" || parts.length === 0) && <BigButton onClick={() => setFinishing(true)}>{visit.status === "completed" ? "Edit visit notes" : "Finish visit"}</BigButton>}
        </div>
      </div>}

      {finishing && <FinishSheet visit={visit} t={t} onCancel={() => setFinishing(false)} onSave={finish} />}
    </div>
  );
}

const Empty = ({ children }) => <div style={{ padding: 30, textAlign: "center", color: GRAY }}>{children}</div>;

function Stat({ label, value, done }) {
  return (
    <div style={{ flex: 1, background: done ? GREEN_LIGHT : "#fff", border: `1.5px solid ${LINE}`, borderRadius: 10, padding: "8px 4px", textAlign: "center" }}>
      <div style={{ fontSize: 20, fontWeight: 800, color: done ? GREEN : NAVY }}>{value}</div>
      <div style={{ fontSize: 11, color: GRAY, fontWeight: 700 }}>{label}</div>
    </div>
  );
}

function PosBadge({ pos }) {
  return (
    <div style={{ minWidth: 44, height: 44, borderRadius: 10, background: NAVY, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <div style={{ fontSize: 9, fontWeight: 700, color: "#fff" }}>POS</div>
      <div style={{ fontSize: 16, fontWeight: 800, color: YELLOW }}>{pos}</div>
    </div>
  );
}

const numInput = { height: 44, textAlign: "center", fontSize: 19, fontWeight: 800, borderRadius: 10, background: "#fff", color: NAVY, boxSizing: "border-box", fontFamily: "inherit", padding: 0 };
const stepBtn = { width: 44, height: 44, borderRadius: 10, border: "1.5px solid #c8d3e8", background: "#fff", fontSize: 24, fontWeight: 800, color: RED, cursor: "pointer", flexShrink: 0 };
const small = { fontSize: 10, fontWeight: 800, color: GRAY, textTransform: "uppercase", marginBottom: 3, textAlign: "center" };

const CountRow = memo(function CountRow({ id, pos, partNum, description, min, last, onHand, need, onChange }) {
  return (
    <div style={{ margin: "8px 12px 0", padding: 10, borderRadius: 12, background: need > 0 ? GOLD_LIGHT : "#fff", border: `2px solid ${need > 0 ? YELLOW : LINE}` }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <PosBadge pos={pos} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>{partNum || "—"}</div>
          <div style={{ fontSize: 12, color: GRAY }}>{description}</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", marginTop: 8 }}>
        <div style={{ width: 62 }}><div style={small}>Min Stock</div><div style={{ ...numInput, display: "flex", alignItems: "center", justifyContent: "center", background: PANEL }}>{min}</div></div>
        <div style={{ width: 68 }}><div style={small}>On Hand</div>
          <input type="number" inputMode="numeric" min="0" value={onHand ?? ""} placeholder="—" aria-label={`On Hand ${partNum}`} title={`Last count: ${last}`}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(id, { on_hand: e.target.value === "" ? null : Math.max(0, parseInt(e.target.value, 10) || 0) })}
            style={{ ...numInput, width: "100%", border: "1.5px solid #c8d3e8" }} />
        </div>
        <div style={{ flex: 1 }} />
        <div><div style={small}>Need</div>
          <div style={{ display: "flex", gap: 6 }}>
            <button style={stepBtn} aria-label="Less" onClick={() => onChange(id, { need: Math.max(0, need - 1) })}>−</button>
            <input type="number" inputMode="numeric" min="0" value={need || ""} placeholder="0" aria-label={`Need ${partNum}`}
              onFocus={(e) => e.target.select()}
              onChange={(e) => onChange(id, { need: Math.max(0, parseInt(e.target.value || "0", 10) || 0) })}
              style={{ ...numInput, width: 50, border: `2px solid ${need > 0 ? YELLOW : "#c8d3e8"}` }} />
            <button style={stepBtn} aria-label="More" onClick={() => onChange(id, { need: need + 1 })}>+</button>
          </div>
        </div>
      </div>
    </div>
  );
});

function PickRow({ r, onToggle }) {
  return (
    <div role="checkbox" aria-checked={r.picked} onClick={onToggle} style={{ display: "flex", gap: 12, alignItems: "center", margin: "8px 12px 0", padding: 12, borderRadius: 12, cursor: "pointer", background: r.picked ? GREEN_LIGHT : "#fff", border: `2px solid ${r.picked ? GREEN : LINE}` }}>
      <div style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0, border: `2px solid ${r.picked ? GREEN : "#94a3b8"}`, background: r.picked ? GREEN : "#fff", color: "#fff", fontSize: 22, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{r.picked ? "✓" : ""}</div>
      <PosBadge pos={r.pos} />
      <div style={{ flex: 1, minWidth: 0, textDecoration: r.picked ? "line-through" : "none", opacity: r.picked ? 0.6 : 1 }}>
        <div style={{ fontWeight: 800, fontSize: 17 }}>{r.part_num || "—"}</div>
        <div style={{ fontSize: 12, color: GRAY }}>{r.description} · Min Stock {r.min_stock} · On Hand {r.on_hand ?? "—"}</div>
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 24, fontWeight: 800, color: r.picked ? GREEN : RED }}>{r.need}</div>
        <div style={{ fontSize: 10, fontWeight: 800, color: GRAY }}>NEED</div>
      </div>
    </div>
  );
}

function FinishSheet({ visit, t, onCancel, onSave }) {
  const [notes, setNotes] = useState(visit.notes || "");
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date().toISOString());
  const end = visit.completed_at || now;
  const missing = t.lines - t.pulled;
  return (
    <div onClick={onCancel} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 80, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", width: "100%", maxWidth: 640, maxHeight: "92vh", overflowY: "auto", borderRadius: "18px 18px 0 0", borderTop: `5px solid ${YELLOW}`, padding: "16px 4px calc(env(safe-area-inset-bottom) + 16px)" }}>
        <div style={{ fontWeight: 800, fontSize: 20, color: NAVY, padding: "0 12px" }}>Finish visit</div>
        <div style={{ display: "flex", gap: 8, padding: "10px 12px 0" }}>
          <Stat label="Items counted" value={t.counted} /><Stat label="Units needed" value={t.units} /><Stat label="Items pulled" value={`${t.pulled}/${t.lines}`} />
        </div>
        <div style={{ margin: "10px 12px 0", fontSize: 14, background: PANEL, borderRadius: 10, padding: 10 }}>
          Start <b>{fmtTime(visit.started_at)}</b> · End <b>{fmtTime(end)}</b> · Duration <b>{fmtDuration(minutesBetween(visit.started_at, end))}</b>
        </div>
        {missing > 0 && <div style={{ margin: "10px 12px 0", background: GOLD_LIGHT, borderRadius: 10, padding: 10, fontSize: 14 }}>⚠️ {missing} item{missing > 1 ? "s" : ""} not checked off as pulled.</div>}
        <div style={{ padding: "10px 12px 0" }}>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Visit notes — what was discussed, what they need, any wins…" style={{ ...searchStyle, resize: "vertical" }} />
        </div>
        <div style={{ display: "flex", gap: 10, padding: "12px 12px 0" }}>
          <BigButton outline color={GRAY} onClick={onCancel}>Cancel</BigButton>
          <BigButton disabled={busy} onClick={async () => { setBusy(true); await onSave(notes.trim()); }}>{busy ? "Saving…" : "Save & finish"}</BigButton>
        </div>
      </div>
    </div>
  );
}
