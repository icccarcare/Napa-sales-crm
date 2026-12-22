import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";
import useTeam from "./team";
import { Top } from "./MoreScreen";
import { NAVY, GRAY, GREEN, RED, Icon, column, fmtTime } from "./ui";
import { navLink, getMapApp } from "./RouteTab";
import { asPlace } from "./deliveriesDb";
import { loadTicket, statusOf, STATUS, initials, storeInstant, minsBetween, startPicking, markReady, undoReady, goOut, markDelivered, undoDelivered, setCar, setDeliveryNote, setLine, saveShortNote, checkAll } from "./ticketsDb";

const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const GOLD_BTN = "linear-gradient(#ffd75e,#f5b800)";
const card = { background: "#fff", borderRadius: 14, boxShadow: SHADOW, padding: "12px 14px" };
const label = { fontSize: 12, fontWeight: 800, color: "#555f82", letterSpacing: ".05em", textTransform: "uppercase" };
const storeClock = (s) => { if (!s) return ""; const d = new Date(String(s).replace(" ", "T") + "Z"); return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }); };
const mins = (m) => (m == null ? "–" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr ${m % 60} min`);

export function Pill({ status }) {
  const s = STATUS[status];
  return <span style={{ display: "inline-block", fontSize: 11, fontWeight: 800, letterSpacing: ".04em", padding: "3px 8px", borderRadius: 8, background: s.bg, color: s.fg, whiteSpace: "nowrap" }}>{s.label}</span>;
}

function PartsList({ lines }) {
  return lines.map((l) => (
    <div key={l.id} style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "6px 0", borderTop: "1px solid #e6eaf5" }}>
      <div style={{ flex: "none", width: 92, fontSize: 13, fontWeight: 800, color: NAVY, wordBreak: "break-all" }}>{l.part || "–"}</div>
      <div style={{ flex: 1, fontSize: 13, color: "#2a3550" }}>{l.descr}{l.status === "short" && <span style={{ display: "block", color: "#8a4b00", fontWeight: 800 }}>Short{l.short_note ? `: ${l.short_note}` : ""}</span>}</div>
      <div style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>×{l.qty}</div>
    </div>
  ));
}

function Step({ state, title, time, sub }) {
  const dot = state === "done" ? { background: GREEN, border: 0 } : state === "now" ? { background: "#f5c400", border: `3px solid ${NAVY}` } : { background: "#fff", border: "2.5px solid #b8c0dc" };
  const col = state === "later" ? GRAY : state === "now" ? NAVY : "#101640";
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start", minHeight: 46 }}>
      <div style={{ flex: "none", width: 26, height: 26, boxSizing: "border-box", borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", ...dot }}>{state === "done" && <Icon name="check" size={16} />}</div>
      <div style={{ flex: 1 }}><div style={{ fontSize: 15, fontWeight: 800, color: col }}>{title}</div>{sub && <div style={{ fontSize: 12, color: GRAY }}>{sub}</div>}</div>
      <div style={{ fontSize: 15, fontWeight: 800, color: col }}>{time}</div>
    </div>
  );
}

const bigBtn = (on = true) => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", boxSizing: "border-box", minHeight: 54, borderRadius: 14, border: 0, background: on ? GOLD_BTN : "#dfe3f0", boxShadow: on ? "0 3px 0 #c9a200" : "none", color: on ? NAVY : "#4a5272", fontWeight: 800, fontSize: 17, fontFamily: "inherit", cursor: on ? "pointer" : "default", textDecoration: "none" });
const outBtn = { minHeight: 46, padding: "0 18px", borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" };

export default function TicketScreen({ id, onBack, onOpenCustomer }) {
  const { me } = useTeam();
  const who = me?.name || null;
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [carSeen, setCarSeen] = useState(null);
  const reload = useCallback(async () => {
    const r = await loadTicket(id);
    if (r.error) setErr("Could not open this ticket. Check your signal and try again."); else { setErr(""); setD(r); }
  }, [id]);
  useEffect(() => { reload(); const t = setInterval(reload, 20000); return () => clearInterval(t); }, [reload]);
  const row = d?.row, lines = d?.lines || [];
  const status = row ? statusOf(row) : "new";
  // Opening a new ticket starts the pick clock
  useEffect(() => { if (row && statusOf(row) === "new") startPicking(row.id, who).then(reload); }, [row?.id, row?.pick_started_at]); // eslint-disable-line
  // A car stop at this customer after Go makes the ticket look delivered
  useEffect(() => {
    if (!row || status !== "out") { setCarSeen(null); return; }
    supabase.from("bouncie_deliveries").select("arrived_at").eq("customer_id", row.customer_id).gte("arrived_at", row.out_at).order("arrived_at").limit(1).then(({ data }) => setCarSeen(data?.[0]?.arrived_at || null));
  }, [row?.id, row?.out_at, status]); // eslint-disable-line

  const act = async (fn) => { setBusy(true); await fn(); await reload(); setBusy(false); };
  const total = lines.length;
  const checked = lines.filter((l) => l.status !== "todo").length;
  const canReady = lines.every((l) => l.status === "done" || (l.status === "short" && (l.short_note || "").trim()));
  const inv = storeInstant(row?.invoice_at);
  const pickMin = minsBetween(inv || row?.pick_started_at, row?.ready_at);
  const waitMin = minsBetween(row?.ready_at, row?.out_at);
  const driveMin = minsBetween(row?.out_at, row?.done_at);
  const totalMin = minsBetween(inv, row?.done_at);
  const title = row?.invoice_no ? `Ticket ${row.invoice_no}` : "Delivery";
  const sub = row ? `${row.customers?.name || "Customer"}${row.car && row.car !== "Either" ? ` · ${row.car}` : ""}` : "";

  if (!row) return <div><Top title="Ticket" onBack={onBack} /><div style={{ ...column, padding: 16, color: err ? RED : GRAY, fontWeight: 700 }}>{err || "Loading…"}</div></div>;

  const setStatus = (l, s) => act(() => setLine(l.id, s, who, s === "short" ? l.short_note || "" : ""));
  const navHref = navLink(asPlace(row), getMapApp());
  const shortLines = lines.filter((l) => l.status === "short");

  return (
    <div>
      <Top title={title} onBack={onBack} right={<Pill status={status} />} />
      <div style={{ ...column, padding: 12, paddingBottom: 130, display: "flex", flexDirection: "column", gap: 10 }}>
        <button onClick={() => onOpenCustomer?.(row.customer_id)} style={{ ...card, display: "block", width: "100%", textAlign: "left", border: 0, fontFamily: "inherit", cursor: "pointer" }}>
          <span style={{ display: "block", fontSize: 16, fontWeight: 800, color: NAVY }}>{sub}</span>
          <span style={{ display: "block", fontSize: 13, color: GRAY, marginTop: 2 }}>{[row.customers?.acct_num, row.invoice_at && `Invoiced ${storeClock(row.invoice_at)}`, d.invoice?.total != null && `$${Number(d.invoice.total).toFixed(2)}`].filter(Boolean).join(" · ")}</span>
        </button>

        {(status === "new" || status === "picking") && <>
          {(d.invoice?.notes || row.note) && <div style={{ background: "#fff7e0", border: "1px solid #f0d78a", borderRadius: 12, padding: "9px 12px", fontSize: 14, color: "#5b4300" }}><b>Counter note:</b> {d.invoice?.notes || row.note}</div>}
          <div style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontSize: 13, color: GRAY }}>Tap a line to check it off. Tap the flag if it is short.</div>
            <div style={{ textAlign: "right", flex: "none", marginLeft: 10 }}><div style={{ fontSize: 22, fontWeight: 800, color: NAVY, lineHeight: 1 }}>{checked} of {total}</div><div style={{ fontSize: 12, fontWeight: 700, color: GRAY }}>lines checked</div></div>
          </div>
          {total === 0 && <div style={{ ...card, color: GRAY, fontSize: 14 }}>This stop has no invoice lines. {row.note ? `It says: ${row.note}.` : ""} Mark it ready when it is boxed up.</div>}
          {lines.map((l) => (
            <div key={l.id} style={{ ...card, padding: "10px 12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44 }}>
                <button onClick={() => setStatus(l, l.status === "done" ? "todo" : "done")} disabled={busy} aria-label={l.status === "done" ? "Uncheck" : "Check off"} style={{ flex: "none", width: 36, height: 36, borderRadius: 10, border: l.status === "todo" ? `2.5px solid ${NAVY}` : 0, background: l.status === "done" ? GREEN : l.status === "short" ? "#d98a00" : "#fff", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>{l.status === "done" && <Icon name="check" size={22} />}{l.status === "short" && <Icon name="flag" size={20} />}</button>
                <button onClick={() => setStatus(l, l.status === "done" ? "todo" : "done")} style={{ flex: 1, minWidth: 0, textAlign: "left", background: "none", border: 0, padding: 0, fontFamily: "inherit", cursor: "pointer" }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: NAVY, textDecoration: l.status === "done" ? "line-through" : "none" }}>{l.part || "No part number"}</span>
                  <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: l.status === "done" ? GRAY : "#101640", textDecoration: l.status === "done" ? "line-through" : "none" }}>{l.descr}</span>
                </button>
                <div style={{ flex: "none", fontSize: 18, fontWeight: 800, color: NAVY }}>×{l.qty}</div>
                <button onClick={() => setStatus(l, l.status === "short" ? "todo" : "short")} disabled={busy} aria-label={l.status === "short" ? "Not short" : "Flag short"} style={{ flex: "none", width: 38, height: 38, borderRadius: 10, border: "1.5px solid #e3c98a", background: l.status === "short" ? "#ffeccc" : "#fff", color: "#8a4b00", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="flag" size={18} /></button>
              </div>
              {l.status === "short" && <input key={`n${l.id}`} defaultValue={l.short_note || ""} onBlur={(e) => { saveShortNote(l.id, e.target.value); setD((x) => ({ ...x, lines: x.lines.map((y) => (y.id === l.id ? { ...y, short_note: e.target.value } : y)) })); }} placeholder="Why is it short? Example: back-ordered, tell the customer" style={{ width: "100%", boxSizing: "border-box", marginTop: 8, minHeight: 44, borderRadius: 10, border: "1.5px solid #e3c98a", padding: "0 10px", fontSize: 15, fontFamily: "inherit" }} />}
            </div>
          ))}
          {total > 0 && checked < total && <button onClick={() => act(() => checkAll(row.id, who))} style={{ background: "none", border: 0, color: NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", padding: 8, cursor: "pointer", textDecoration: "underline" }}>Already pulled it all? Check every line</button>}
        </>}

        {status !== "new" && status !== "picking" && <>
          <div style={card}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>{total ? `${total - shortLines.length} of ${total} lines pulled` : "Ready to go"}{shortLines.length > 0 && <span style={{ color: "#8a4b00" }}> · {shortLines.length} short</span>}</div>
            {row.ready_by && <div style={{ fontSize: 13, color: GRAY, marginBottom: 4 }}>Checked by {initials(row.ready_by)}</div>}
            <PartsList lines={lines} />
          </div>
          <div style={{ ...card, paddingBottom: 6 }}>
            <Step state="done" title="Invoiced" time={storeClock(row.invoice_at)} sub={row.invoice_no ? `Inv ${row.invoice_no}${d.invoice?.total != null ? ` · $${Number(d.invoice.total).toFixed(2)}` : ""}` : null} />
            <Step state="done" title="Ready for delivery" time={fmtTime(row.ready_at)} sub={[pickMin != null && `${mins(pickMin)} to pick`, row.ready_by && `by ${initials(row.ready_by)}`].filter(Boolean).join(" · ")} />
            <Step state={row.out_at ? "done" : "now"} title="Out for delivery" time={row.out_at ? fmtTime(row.out_at) : "Next"} sub={row.out_at ? [row.car !== "Either" && row.car, row.out_by && `tapped Go, ${initials(row.out_by)}`].filter(Boolean).join(" · ") : (row.car === "Walk" ? "Tap Walking it over when it leaves" : "Tap Go when it leaves")} />
            <Step state={row.done_at ? "done" : "later"} title="Delivered" time={row.done_at ? fmtTime(row.done_at) : ""} sub={row.done_at ? [row.delivered_by && `tapped by ${initials(row.delivered_by)}`, row.delivered_how === "bouncie" && "car stop matched"].filter(Boolean).join(" · ") : "Tap Delivered at the customer"} />
          </div>
        </>}

        {status === "ready" && <div style={card}>
          <div style={{ ...label, marginBottom: 8 }}>Taking it by</div>
          <div style={{ display: "flex", gap: 8 }}>{["Transit", "Escape", "Walk"].map((c) => <button key={c} onClick={() => act(() => setCar(row.id, c))} style={{ flex: 1, minHeight: 48, borderRadius: 12, border: row.car === c ? 0 : "1.5px solid #c9d1ea", background: row.car === c ? NAVY : "#fff", color: row.car === c ? "#fff" : NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>{c}</button>)}</div>
          <div style={{ fontSize: 13, color: GRAY, marginTop: 10 }}>{[row.customers?.address || row.customers?.full_address, row.customers?.town].filter(Boolean).join(", ")}</div>
        </div>}

        {(status === "out" || status === "delivered") && <div style={card}>
          <div style={{ ...label, marginBottom: 6 }}>Note</div>
          <input key={`dn${row.id}${row.delivery_note || ""}`} defaultValue={row.delivery_note || ""} onBlur={(e) => { if (e.target.value !== (row.delivery_note || "")) act(() => setDeliveryNote(row.id, e.target.value.trim())); }} placeholder="Example: left with the front desk, signed by the foreman" style={{ width: "100%", boxSizing: "border-box", minHeight: 46, borderRadius: 10, border: "1.5px solid #c8d3e8", padding: "0 10px", fontSize: 15, fontFamily: "inherit" }} />
        </div>}

        {status === "out" && carSeen && <div style={{ background: "#e8f6ee", border: "1.5px solid #9bd5b2", borderRadius: 12, padding: "10px 12px" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#0b5a30" }}>The car stopped here at {fmtTime(carSeen)}. Looks delivered.</div>
          <button onClick={() => act(() => markDelivered(row.id, who, "bouncie", carSeen))} style={{ ...outBtn, marginTop: 8, borderColor: "#0b5a30", color: "#0b5a30" }}>Confirm delivered</button>
        </div>}

        {status === "delivered" && <>
          <div style={{ ...card, display: "flex", padding: "12px 6px" }}>
            {[[mins(pickMin), "Pick"], [mins(waitMin), "Waiting"], [mins(driveMin), "Drive"], [mins(totalMin), "Invoice to door"]].map(([v, l]) => <div key={l} style={{ flex: 1, textAlign: "center" }}><div style={{ fontSize: 17, fontWeight: 800, color: NAVY, lineHeight: 1.15 }}>{v}</div><div style={{ fontSize: 11, fontWeight: 700, color: GRAY }}>{l}</div></div>)}
          </div>
        </>}
      </div>

      <div style={{ position: "sticky", bottom: "calc(env(safe-area-inset-bottom) + 58px)", zIndex: 30, background: "#fff", borderTop: "1px solid #dde3f2", padding: "10px 12px 12px" }}>
        <div style={{ ...column, display: "flex", flexDirection: "column", gap: 8 }}>
          {(status === "new" || status === "picking") && <>
            <button disabled={!canReady || busy} onClick={async () => { setBusy(true); const e = await markReady(row.id, who); if (e) { setBusy(false); window.alert("Could not mark it ready. Check your signal and try again."); return; } onBack?.(); }} style={bigBtn(canReady && !busy)}>{canReady ? "Mark ready for delivery" : "Check every line to continue"}</button>
            {!canReady && total > 0 && <div style={{ fontSize: 12, color: GRAY, textAlign: "center" }}>{total - checked} line{total - checked === 1 ? "" : "s"} left to check. A short line counts once you add a note.</div>}
          </>}
          {status === "ready" && <>
            {row.car === "Walk"
              ? <button disabled={busy} onClick={() => act(() => goOut(row.id, who, "Walk"))} style={bigBtn(true)}>Walking it over</button>
              : <a href={navHref} target="_blank" rel="noreferrer" onClick={() => goOut(row.id, who, row.car === "Either" ? null : row.car).then(reload)} style={bigBtn(true)}><Icon name="navigate" size={22} />Go · Open in Maps</a>}
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={() => act(() => undoReady(row.id))} style={outBtn}>Back to picking</button>
              <div style={{ flex: 1, textAlign: "center", fontSize: 13, fontWeight: 700, color: GRAY }}>Delivered unlocks after {row.car === "Walk" ? "you tap Walking it over" : "Go"}</div>
            </div>
          </>}
          {status === "out" && <>
            <button disabled={busy} onClick={() => act(() => markDelivered(row.id, who))} style={bigBtn(true)}><Icon name="check" size={22} />Delivered</button>
            {row.car !== "Walk" && <a href={navHref} target="_blank" rel="noreferrer" style={{ ...outBtn, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>Open in Maps again</a>}
          </>}
          {status === "delivered" && <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => act(() => undoDelivered(row.id))} style={outBtn}>Undo delivered</button>
            <button onClick={onBack} style={{ ...bigBtn(true), flex: 1, minHeight: 46, fontSize: 16 }}>Back to Deliveries</button>
          </div>}
        </div>
      </div>
    </div>
  );
}

// Finished tickets for one customer, shown in their card
export function TicketHistory({ customerId }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    supabase.from("planned_deliveries").select("id, invoice_no, done_at, delivered_by, delivery_lines(part, descr, qty, status)").eq("customer_id", customerId).not("done_at", "is", null).order("done_at", { ascending: false }).limit(8)
      .then(({ data }) => setRows((data || []).filter((r) => r.invoice_no)));
  }, [customerId]);
  if (!rows.length) return null;
  return (
    <div style={{ marginBottom: 14, padding: "12px 16px", background: "#eef2fb", borderRadius: 10, border: "1.5px solid #cfd8f0" }}>
      <div style={{ fontWeight: 700, fontSize: 13, color: "#14137a", marginBottom: 8 }}>🧾 Delivery tickets</div>
      {rows.map((r) => {
        const ls = r.delivery_lines || [];
        const shorts = ls.filter((l) => l.status === "short").length;
        return <div key={r.id} style={{ fontSize: 13, color: "#1c2a55", padding: "4px 0", borderTop: "1px solid #dbe2f5" }}><b>{new Date(r.done_at).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</b> · {new Date(r.done_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · Inv {r.invoice_no}{ls.length ? ` · ${ls.length} part${ls.length === 1 ? "" : "s"}` : ""}{shorts ? ` · ${shorts} short` : ""}<div style={{ color: "#555f82", fontSize: 12 }}>{ls.slice(0, 3).map((l) => `${l.part || l.descr} ×${l.qty}`).join(" · ")}{ls.length > 3 ? ` · +${ls.length - 3} more` : ""}</div></div>;
      })}
    </div>
  );
}
