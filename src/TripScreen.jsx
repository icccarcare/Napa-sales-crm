import { useState, useMemo } from "react";
import usePlanned, { asPlace, invoiceText } from "./deliveriesDb";
import { Top } from "./MoreScreen";
import { NAVY, GRAY, GREEN, Icon, column } from "./ui";
import { navLink, getMapApp } from "./RouteTab";
import useTeam from "./team";
import { Pill } from "./TicketScreen";
import { statusOf, initials, splitTrip, takeOffTrip, addToTrip, setTripCar, tripGo, tripDelivered } from "./ticketsDb";
import { timeText } from "./useDeliveries";

const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const GOLD_BTN = "linear-gradient(#ffd75e,#f5b800)";
const card = { background: "#fff", borderRadius: 14, boxShadow: SHADOW, padding: "12px 14px" };
const label = { fontSize: 12, fontWeight: 800, color: "#555f82", letterSpacing: ".05em", textTransform: "uppercase" };
const RANK = { new: 0, picking: 1, ready: 2, out: 3, delivered: 4 };
const CARS = ["Transit", "Escape", "Walk"];

// Group a trip's orders into stops: all invoices for the same customer are one stop.
export function stopsOf(rows) {
  const out = [];
  rows.forEach((r) => {
    let s = out.find((x) => x.customerId === r.customer_id);
    if (!s) { s = { customerId: r.customer_id, rows: [] }; out.push(s); }
    s.rows.push(r);
  });
  return out.map((s) => {
    const open = s.rows.filter((r) => !r.done_at);
    const st = open.length ? ["new", "picking", "ready", "out"][Math.min(...open.map((r) => RANK[statusOf(r)]))] : "delivered";
    return { ...s, open, status: st, name: s.rows[0].customers?.name || "Customer", acct: s.rows[0].customers?.acct_num };
  });
}
export const tripTitle = (rows) => {
  const names = [...new Set(rows.map((r) => r.customers?.name).filter(Boolean))];
  if (names.length === 1) return names[0];
  const base = names.map((n) => n.replace(/\s*\([^)]*\)\s*$/, ""));
  if (new Set(base).size === 1) return `${base[0]} (${names.map((n) => (n.match(/\(([^)]*)\)\s*$/) || [])[1]).filter(Boolean).join(" + ")})`;
  return names.slice(0, 2).join(" + ") + (names.length > 2 ? ` +${names.length - 2}` : "");
};

export default function TripScreen({ tripId, onBack, onOpenTicket }) {
  const { rows, ready } = usePlanned();
  const { me } = useTeam();
  const who = me?.name || null;
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const mine = useMemo(() => rows.filter((r) => r.trip_id === tripId), [rows, tripId]);
  const stops = useMemo(() => stopsOf(mine), [mine]);
  const open = mine.filter((r) => !r.done_at);
  const notOut = open.filter((r) => !r.out_at);
  const isOut = open.length > 0 && notOut.length === 0;
  const waiting = notOut.filter((r) => statusOf(r) !== "ready");
  const car = mine.find((r) => r.car && r.car !== "Either")?.car || "Either";
  const nextStop = stops.find((s) => s.open.length);
  const act = async (fn) => { setBusy(true); await fn(); setBusy(false); };
  const bigBtn = (gold, off) => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52, borderRadius: 14, border: 0, width: "100%", boxSizing: "border-box", fontFamily: "inherit", fontWeight: 800, fontSize: 17, textDecoration: "none", cursor: off ? "default" : "pointer", background: off ? "#dfe3f0" : gold ? GOLD_BTN : "#fff", boxShadow: off || !gold ? "none" : "0 3px 0 #c9a200", color: off ? "#4a5272" : NAVY, ...(gold || off ? {} : { border: `2px solid ${NAVY}` }) });
  const smallBtn = { flex: 1, minHeight: 44, borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" };

  if (!ready) return <div><Top title="Trip" onBack={onBack} /><div style={{ ...column, padding: 16, color: GRAY }}>Loading…</div></div>;
  if (!mine.length) return <div><Top title="Trip" onBack={onBack} /><div style={{ ...column, padding: 16, color: GRAY }}>This trip has no orders left.<button onClick={onBack} style={{ ...smallBtn, display: "block", marginTop: 12, width: "100%" }}>Back to Deliveries</button></div></div>;

  const lineCount = open.reduce((n, r) => n + (r.progress?.total || r.items?.length || 0), 0);
  const tripStatus = !open.length ? "delivered" : isOut ? "out" : waiting.length ? ["new", "picking", "ready"][Math.min(...waiting.map((r) => RANK[statusOf(r)]))] : "ready";
  const walking = car === "Walk";
  const goHref = nextStop ? navLink(asPlace(nextStop.open[0]), getMapApp()) : "#";
  const ids = (list) => list.map((r) => r.id);

  const stopCard = (s, i) => {
    const prevOpen = stops.slice(0, i).some((x) => x.open.length);
    const seen = s.open.find((r) => r.carSeen);
    return (
      <div key={s.customerId} style={{ ...card, opacity: s.status === "delivered" ? 0.8 : 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: "none", width: 26, height: 26, borderRadius: 13, background: s.status === "delivered" ? GREEN : NAVY, color: "#fff", fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{s.status === "delivered" ? <Icon name="check" size={16} /> : i + 1}</div>
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 15, fontWeight: 800, color: NAVY }}>{s.name}</div><div style={{ fontSize: 12, color: GRAY }}>{[s.acct, `Inv ${s.rows.map((r) => r.invoice_no).filter(Boolean).join(" + ")}`].filter(Boolean).join(" · ")}</div></div>
          <Pill status={s.status} />
        </div>
        {s.rows.map((r) => {
          const prog = r.progress || { total: 0, checked: 0 };
          const t = statusOf(r);
          return (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, borderTop: "1px solid #e6eaf5", paddingTop: 8 }}>
              <button onClick={() => onOpenTicket?.(r.id)} style={{ flex: 1, minWidth: 0, background: "none", border: 0, padding: 0, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}>
                <span style={{ display: "block", fontSize: 13, fontWeight: 800, color: "#101640" }}>Inv {r.invoice_no || ""} · {t === "delivered" ? `Delivered ${timeText(r.done_at)}${r.delivered_by ? ` · ${initials(r.delivered_by)}` : ""}` : t === "new" || t === "picking" ? `${prog.checked} of ${prog.total || r.items?.length || 0} lines checked` : t === "ready" ? `Ready ${timeText(r.ready_at)}` : `Out ${timeText(r.out_at)}`}</span>
                <span style={{ display: "block", fontSize: 12, fontWeight: 800, color: NAVY, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(r.items || []).slice(0, 3).map((it) => `${it.part || it.desc} ×${it.qty}`).join(" · ")}{(r.items || []).length > 3 ? ` · +${r.items.length - 3} more` : ""}</span>
              </button>
              <button onClick={() => onOpenTicket?.(r.id)} style={{ flex: "none", minHeight: 40, padding: "0 12px", borderRadius: 10, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>{t === "delivered" ? "View" : t === "new" || t === "picking" ? "Pick" : "Open"}</button>
              {!r.out_at && !r.done_at && mine.length > 2 && <button onClick={() => act(() => takeOffTrip([r.id]))} aria-label="Take off trip" style={{ flex: "none", background: "none", border: 0, color: GRAY, fontSize: 22, width: 28, height: 36, cursor: "pointer" }}>×</button>}
            </div>
          );
        })}
        {isOut && s.open.length > 0 && (
          <div style={{ marginTop: 10 }}>
            {seen && <div style={{ fontSize: 12, fontWeight: 800, color: "#8a4b00", marginBottom: 6 }}>Car stopped here {timeText(seen.carSeen)}. Looks delivered, confirm it.</div>}
            {prevOpen
              ? <div style={bigBtn(false, true)}>Delivered after stop {stops.findIndex((x) => x.open.length) + 1}</div>
              : <button disabled={busy} onClick={() => act(() => tripDelivered(ids(s.open), who))} style={bigBtn(true)}><Icon name="check" size={22} />Delivered{s.open.length > 1 ? ` · all ${s.open.length} orders` : ""}</button>}
          </div>
        )}
      </div>
    );
  };

  const candidates = rows.filter((r) => !r.trip_id && !r.done_at && !r.out_at);
  return (
    <div>
      <Top title="Trip" onBack={onBack} right={<Pill status={tripStatus} />} />
      <div style={{ ...column, padding: 12, paddingBottom: 130, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 18, fontWeight: 800, color: NAVY, padding: "0 2px" }}>{tripTitle(mine)}</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: GRAY, padding: "0 2px", marginTop: -6 }}>{open.length} of {mine.length} order{mine.length === 1 ? "" : "s"} still open · {stops.length} stop{stops.length === 1 ? "" : "s"} · {lineCount} lines</div>
        {stops.map(stopCard)}
        {!isOut && open.length > 0 && (
          <div style={card}>
            <div style={{ ...label, marginBottom: 8 }}>Taking it by</div>
            <div style={{ display: "flex", gap: 8 }}>
              {CARS.map((c) => <button key={c} onClick={() => act(() => setTripCar(ids(open), c))} style={{ flex: 1, minHeight: 48, borderRadius: 12, border: car === c ? 0 : "1px solid #c9d1ea", background: car === c ? NAVY : "#fff", color: car === c ? "#fff" : NAVY, fontWeight: car === c ? 800 : 700, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>{c}</button>)}
            </div>
            {nextStop && <div style={{ fontSize: 13, color: GRAY, marginTop: 10 }}>First stop: {nextStop.name}{stops.length > 1 ? `, then ${stops.filter((x) => x !== nextStop && x.open.length).map((x) => x.name).join(", ")}` : ""}</div>}
          </div>
        )}
        {waiting.length > 0 && !isOut && <div style={{ fontSize: 12, color: GRAY, padding: "0 4px" }}>{waiting.length === 1 ? "One order is" : `${waiting.length} orders are`} not ready yet. Finish picking, then Go unlocks for the whole trip.</div>}
        {!open.length && <div style={{ ...card, color: "#0b5a30", fontWeight: 800 }}>Every order on this trip is delivered.</div>}
      </div>
      <div style={{ position: "sticky", bottom: "calc(env(safe-area-inset-bottom) + 58px)", zIndex: 30, background: "#fff", borderTop: "1px solid #dde3f2", padding: "10px 12px 12px" }}>
        <div style={{ maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {!open.length ? <button onClick={onBack} style={bigBtn(true)}>Back to Deliveries</button>
            : isOut ? (!walking && nextStop ? <a href={goHref} target="_blank" rel="noreferrer" style={bigBtn(true)}><Icon name="navigate" size={22} />Open route in Maps</a> : <div style={{ textAlign: "center", fontSize: 13, color: GRAY, fontWeight: 700 }}>Tap Delivered at each stop</div>)
            : waiting.length ? <div style={bigBtn(false, true)}>Go is waiting on {waiting.length} order{waiting.length === 1 ? "" : "s"}</div>
            : walking ? <button disabled={busy} onClick={() => act(() => tripGo(ids(notOut), who, "Walk"))} style={bigBtn(true)}>Walking it over</button>
            : <a href={goHref} target="_blank" rel="noreferrer" onClick={() => tripGo(ids(notOut), who, car === "Either" ? null : car)} style={bigBtn(true)}><Icon name="navigate" size={22} />Go · Open in Maps</a>}
          {!isOut && open.length > 0 && <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => { if (window.confirm("Split this trip back into separate orders?")) act(async () => { await splitTrip(tripId); onBack(); }); }} style={smallBtn}>Split trip</button>
            <button onClick={() => setAdding(true)} style={smallBtn}>Add an order</button>
          </div>}
        </div>
      </div>
      {adding && (
        <div onClick={() => setAdding(false)} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(16,22,64,.45)", display: "flex", alignItems: "flex-end" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "75%", overflowY: "auto", background: "#f3f6fb", borderRadius: "20px 20px 0 0", padding: "14px 16px calc(env(safe-area-inset-bottom) + 16px)" }}>
            <div style={{ fontSize: 19, fontWeight: 800, color: NAVY, marginBottom: 10 }}>Add an order to this trip</div>
            {candidates.length === 0 && <div style={{ color: GRAY }}>No other open orders to add.</div>}
            {candidates.map((r) => <button key={r.id} onClick={() => act(async () => { await addToTrip(tripId, [r.id]); setAdding(false); })} style={{ display: "block", width: "100%", textAlign: "left", background: "#fff", border: 0, borderRadius: 12, padding: "10px 12px", marginTop: 8, fontFamily: "inherit", cursor: "pointer", boxShadow: SHADOW }}><span style={{ fontWeight: 800, color: NAVY, fontSize: 16 }}>{r.customers?.name}</span><br /><span style={{ fontSize: 13, color: GRAY }}>{[r.customers?.acct_num, r.invoice_no && `Inv ${r.invoice_no}`, invoiceText(r.invoice_at)].filter(Boolean).join(" · ")}</span></button>)}
          </div>
        </div>
      )}
    </div>
  );
}
