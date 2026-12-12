import { useState } from "react";
import useTeam from "./team";
import { addSale, undoSale, leftNow } from "./challengeDb";
import { PersonDot } from "./Tasks";
import { NAVY, RED, YELLOW, GRAY, LINE, GOLD_LIGHT, isoDate, fmtDate, cardStyle } from "./ui";

export default function Challenge({ challenge, reportDate, sales }) {
  const { members, me } = useTeam();
  const [popup, setPopup] = useState(null); // { sale, item, count }
  const [error, setError] = useState(null);
  const [need, setNeed] = useState(false);
  const [list, setList] = useState(false);
  const today = isoDate();
  const allOut = challenge.items.every((i) => leftNow(i, sales, reportDate) <= 0);
  const mine = me ? sales.filter((s) => s.team_member_id === me.id) : [];
  const money = (n) => `$${Number(n).toFixed(2)}`;

  const sold = async (item) => {
    if (!me) { setNeed(true); return; }
    setNeed(false); setError(null);
    try {
      const sale = await addSale({ sold_on: today, challenge_ends: challenge.ends, part: item.part, name: item.name, spiff: item.spiff, team_member_id: me.id });
      setPopup({ sale, item, count: mine.length + 1, total: mine.reduce((n, s) => n + Number(s.spiff), 0) + Number(item.spiff) });
    } catch (e) { setError(e.message || String(e)); }
  };
  const giveBack = async (sale) => {
    if (!window.confirm(`Return ${sale.name || sale.part}? It will go back on the count and the spiff comes off.`)) return;
    try { await undoSale(sale.id); } catch (e) { setError(e.message || String(e)); }
  };
  const undo = async () => { const id = popup.sale.id; setPopup(null); try { await undoSale(id); } catch (e) { setError(e.message || String(e)); } };

  return (
    <div style={{ margin: "10px 12px 0" }}>
      <div style={{ background: NAVY, color: "#fff", borderRadius: "12px 12px 0 0", padding: "12px 14px" }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".06em", color: YELLOW }}>SELL-OUT CHALLENGE</div>
        <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{challenge.title.replace(/^Sell-out challenge:\s*/i, "")}</div>
        <div style={{ fontSize: 12, marginTop: 4 }}>{allOut ? "All sold out. A new set is coming." : "Runs until every item is sold"} · {challenge.bonus}</div>
      </div>
      <div style={{ background: "#fff", border: `1.5px solid ${LINE}`, borderTop: 0, borderRadius: "0 0 12px 12px", overflow: "hidden" }}>
        {challenge.items.map((i, k) => {
          const left = leftNow(i, sales, reportDate);
          const out = left <= 0;
          return (
            <div key={i.part} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 12px", borderTop: k ? `1px solid ${LINE}` : 0, background: out ? GOLD_LIGHT : "#fff" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: out ? GRAY : NAVY, textDecoration: out ? "line-through" : "none" }}>{i.name}</div>
                <div style={{ fontSize: 12, color: GRAY }}>{i.part} · {money(i.price)} · <b style={{ color: "#2a3550" }}>{out ? "0 left" : `${left} left`}</b></div>
              </div>
              <span style={{ background: YELLOW, color: NAVY, fontSize: 12, fontWeight: 800, padding: "4px 9px", borderRadius: 999, whiteSpace: "nowrap" }}>{money(i.spiff)}</span>
              <button disabled={out} onClick={() => sold(i)} style={{ minWidth: 78, minHeight: 44, borderRadius: 10, border: 0, fontFamily: "inherit", fontWeight: 800, fontSize: 13, background: out ? "#e9eaf2" : NAVY, color: out ? "#4a4d5e" : "#fff", cursor: out ? "default" : "pointer" }}>{out ? "Sold out" : "Tap: sold"}</button>
            </div>
          );
        })}
        <div style={{ padding: "10px 12px", borderTop: `1px solid ${LINE}`, fontSize: 13, color: GRAY, display: "flex", alignItems: "center", gap: 8 }}>
          {me ? <><PersonDot member={members.find((m) => m.id === me.id)} size={22} /><span><b style={{ color: NAVY }}>{me.name}</b>: {mine.length} sold · {money(mine.reduce((n, s) => n + Number(s.spiff), 0))} in spiffs</span></>
              : <span>Pick your name at the top of Home to count sales.</span>}
          {sales.length > 0 && <button onClick={() => setList((v) => !v)} aria-expanded={list} style={{ marginLeft: "auto", minHeight: 36, padding: "0 12px", borderRadius: 8, border: `1.5px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap" }}>{list ? "Hide sales" : `All sales (${sales.length})`}</button>}
        </div>
        {list && sales.length > 0 && <div style={{ borderTop: `1px solid ${LINE}` }}>
          {[...sales].reverse().map((sa) => {
            const who = members.find((m) => m.id === sa.team_member_id);
            return (
              <div key={sa.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderTop: `1px solid ${LINE}` }}>
                <PersonDot member={who} size={24} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: NAVY }}>{sa.name || sa.part}</div>
                  <div style={{ fontSize: 12, color: GRAY }}>{who?.name || "Someone"} · {fmtDate(sa.sold_on).replace(/, \d{4}$/, "")} · {money(sa.spiff)}</div>
                </div>
                <button onClick={() => giveBack(sa)} style={{ minHeight: 40, padding: "0 12px", borderRadius: 8, border: `2px solid ${RED}`, background: "#fff", color: RED, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>Return</button>
              </div>
            );
          })}
        </div>}
      </div>
      {need && <div style={{ ...cardStyle, margin: "8px 0 0", color: RED, fontSize: 14 }}>Pick your name at the top of Home first, then tap sold.</div>}
      {error && <div style={{ ...cardStyle, margin: "8px 0 0", color: RED, fontSize: 14 }}>{error}</div>}
      {popup && (
        <div onClick={() => setPopup(null)} style={{ position: "fixed", inset: 0, background: "rgba(20,20,43,.6)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div role="dialog" aria-label="Sale counted" onClick={(e) => e.stopPropagation()} style={{ background: "#fff", border: `3px solid ${YELLOW}`, borderRadius: 20, padding: "22px 20px", textAlign: "center", width: "100%", maxWidth: 340, boxShadow: "0 12px 32px rgba(0,0,0,.3)" }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: NAVY }}>Way to go, {me?.name}!</div>
            <div style={{ fontSize: 14, marginTop: 6 }}>Sold {popup.item.name}</div>
            <div style={{ display: "inline-block", marginTop: 14, background: GOLD_LIGHT, borderRadius: 999, padding: "9px 16px", fontSize: 15, fontWeight: 800 }}>+{money(popup.item.spiff)} spiff · {popup.count} sold</div>
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button onClick={undo} style={{ flex: 1, minHeight: 46, borderRadius: 10, border: `2px solid ${RED}`, background: "#fff", color: RED, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>Undo</button>
              <button onClick={() => setPopup(null)} style={{ flex: 1, minHeight: 46, borderRadius: 10, border: 0, background: NAVY, color: "#fff", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>Nice</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
