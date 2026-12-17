import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabase";
import { NAVY, RED, GRAY, WEEK, errorText } from "./ui";

// Weekly visit days on the customer detail screen. Each tap saves right away.
export default function VisitDays({ customerId, compact }) {
  const [days, setDays] = useState(null);
  const [status, setStatus] = useState("");
  const latest = useRef([]);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    supabase.from("route_customers").select("visit_days").eq("customer_id", customerId).then(({ data, error }) => {
      if (error) return setStatus(errorText(error));
      latest.current = data[0]?.visit_days || [];
      setDays(latest.current);
    });
  }, [customerId]);

  const toggle = (day) => {
    const next = latest.current.includes(day) ? latest.current.filter((d) => d !== day) : [...latest.current, day];
    latest.current = next;
    setDays(next);
    setStatus("Saving…");
    // Saves run one at a time so quick taps can't finish out of order
    queue.current = queue.current.then(async () => {
      const { error } = await supabase.from("route_customers").upsert({ customer_id: customerId, visit_days: next }, { onConflict: "customer_id" });
      // Tell an open Route tab to reload
      if (!error) window.dispatchEvent(new Event("schedule-changed"));
      setStatus(error ? "Not saved: " + errorText(error) : "Saved");
    });
  };

  if (compact) {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: NAVY, marginRight: 2 }}>VISIT DAYS</span>
          {WEEK.map((d) => {
            const on = !!days?.includes(d);
            return <button key={d} type="button" aria-pressed={on} disabled={!days} onClick={() => toggle(d)} style={{ minHeight: 36, padding: "0 12px", borderRadius: 18, border: 0, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", background: on ? "linear-gradient(#ffd75e,#f5b800)" : "#e6e8fb", color: on ? "#1a1a1a" : "#555f82", boxShadow: on ? "0 2px 0 #c9a200" : "none" }}>{d}</button>;
          })}
        </div>
        {status.startsWith("Not") && <div style={{ fontSize: 12, color: RED, marginTop: 6 }}>{status}</div>}
      </div>
    );
  }
  return (
    <div style={{ marginBottom: 16, padding: 14, background: "#f8fafc", borderRadius: 10, border: "1.5px solid #e2e8f0" }}>
      <div style={{ fontWeight: 800, fontSize: 13, color: NAVY, marginBottom: 8 }}>🗓️ Weekly Visit Days</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 6 }}>
        {WEEK.map((d) => {
          const on = !!days?.includes(d);
          return <button key={d} type="button" aria-pressed={on} disabled={!days} onClick={() => toggle(d)} style={{ padding: "11px 0", borderRadius: 8, fontWeight: 800, fontSize: 13, cursor: "pointer", border: `1.5px solid ${on ? RED : "#c8d3e8"}`, background: on ? RED : "#fff", color: on ? "#fff" : NAVY }}>{d}</button>;
        })}
      </div>
      <div style={{ fontSize: 12, color: status.startsWith("Not") ? RED : GRAY, marginTop: 7 }}>{status || "Tap a day to add or remove it. Saves right away."}</div>
    </div>
  );
}
