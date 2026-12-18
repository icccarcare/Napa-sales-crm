import { useState, useMemo } from "react";
import useCalls, { callTime, callDay, talkText, prettyNumber } from "./useCalls";
import { NAVY, GRAY, GREEN, RED, cardStyle } from "./ui";

// Full call list: pick a day, filter, and see every call with who it was and how long it lasted.
const chip = (on) => ({ border: 0, borderRadius: 18, padding: "8px 14px", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", background: on ? NAVY : "#e6ecf8", color: on ? "#fff" : NAVY, whiteSpace: "nowrap" });

export default function CallLog({ onClose }) {
  const all = useCalls(null, 500);
  const [dayIdx, setDayIdx] = useState(0);
  const [filter, setFilter] = useState("all");

  const days = useMemo(() => [...new Set(all.map((c) => new Date(c.called_at).toDateString()))], [all]);
  const day = days[dayIdx];
  const todays = all.filter((c) => new Date(c.called_at).toDateString() === day);
  const shown = todays.filter((c) => filter === "all" ? true : filter === "customers" ? !!c.customers?.name : filter === "unknown" ? !c.customers?.name : c.direction === "out");
  const ins = todays.filter((c) => c.direction === "in").length;
  const outs = todays.length - ins;
  const known = todays.filter((c) => c.customers?.name).length;
  const talk = todays.reduce((a, c) => a + (c.duration_sec || 0), 0);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#f2f4fa", zIndex: 60, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: NAVY, color: "#fff", padding: "calc(env(safe-area-inset-top) + 14px) 14px 12px", zIndex: 2 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>📞 Phone calls</div>
          <button onClick={onClose} style={{ background: "#fff", color: NAVY, border: 0, borderRadius: 10, padding: "8px 14px", fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>Close</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
          <button disabled={dayIdx >= days.length - 1} onClick={() => setDayIdx(dayIdx + 1)} style={{ ...chip(false), opacity: dayIdx >= days.length - 1 ? 0.4 : 1 }}>‹ Earlier</button>
          <div style={{ fontWeight: 800, fontSize: 16 }}>{todays[0] ? callDay(todays[0].called_at) : "No calls"}</div>
          <button disabled={dayIdx === 0} onClick={() => setDayIdx(dayIdx - 1)} style={{ ...chip(false), opacity: dayIdx === 0 ? 0.4 : 1 }}>Later ›</button>
        </div>
      </div>

      <div style={{ padding: "12px 14px 0" }}>
        <div style={{ ...cardStyle, margin: 0, padding: "12px 14px", display: "flex", justifyContent: "space-between", textAlign: "center" }}>
          <Stat n={ins} t="in" /><Stat n={outs} t="out" /><Stat n={known} t="customers" /><Stat n={Math.round(talk / 60)} t="min talking" />
        </div>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "12px 0 4px" }}>
          {[["all", "All"], ["customers", "Customers"], ["unknown", "Not in CRM"], ["out", "We called"]].map(([k, t]) => <button key={k} onClick={() => setFilter(k)} style={chip(filter === k)}>{t}</button>)}
        </div>
      </div>

      <div style={{ padding: "4px 14px 40px" }}>
        {shown.length === 0 && <div style={{ ...cardStyle, color: GRAY }}>Nothing here.</div>}
        {shown.map((c) => {
          const name = c.customers?.name;
          const inbound = c.direction === "in";
          return (
            <div key={c.id} style={{ ...cardStyle, margin: "8px 0 0", padding: "10px 12px", display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ width: 38, height: 38, borderRadius: 19, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 800, background: inbound ? "#e3f4ea" : "#e6ecf8", color: inbound ? GREEN : NAVY }}>{inbound ? "↙" : "↗"}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, color: name ? NAVY : RED, overflow: "hidden", textOverflow: "ellipsis" }}>{name || "Not in the CRM"}</div>
                <div style={{ fontSize: 13, color: GRAY }}>{prettyNumber(c.other_number)}{c.caller_name ? ` · ${c.caller_name.replace(/^(\[V\]\s*)+/, "")}` : ""}</div>
              </div>
              <div style={{ textAlign: "right", flex: "none" }}>
                <div style={{ fontWeight: 800, color: NAVY }}>{callTime(c.called_at)}</div>
                <div style={{ fontSize: 13, color: GRAY }}>{talkText(c.duration_sec)}{c.extension ? ` · ext ${c.extension}` : ""}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ n, t }) {
  return <div style={{ flex: 1 }}><div style={{ fontSize: 24, fontWeight: 800, color: NAVY }}>{n}</div><div style={{ fontSize: 12, color: GRAY, fontWeight: 700 }}>{t}</div></div>;
}
