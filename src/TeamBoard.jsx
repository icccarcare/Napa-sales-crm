import { useState, useEffect } from "react";
import { supabase } from "./supabase";
import useTeam from "./team";
import { useChallengeSales } from "./challengeDb";
import { PersonDot } from "./Tasks";
import { NAVY, YELLOW, GRAY, LINE, isoDate, fmtDate, Header, ErrorBox, cardStyle, column } from "./ui";

const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
const first = (full) => String(full || "").split(" ")[0];

export default function TeamBoard() {
  const { members } = useTeam();
  const [report, setReport] = useState(undefined);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState("today");
  const d = report?.data;
  const sales = useChallengeSales(d?.challenge?.ends);
  useEffect(() => {
    supabase.from("sales_reports").select("report_date, data").order("report_date", { ascending: false }).limit(1)
      .then(({ data, error }) => { if (error) { setError(error); setReport(null); } else setReport(data[0] || null); });
  }, []);

  const key = mode === "today" ? "today" : "mtd";
  const rows = d ? [...d.team].sort((a, b) => b[key] - a[key]) : [];
  const total = d ? d[key].sales : 0;
  const today = isoDate();
  const tapsToday = {};
  sales.filter((s) => s.sold_on === today).forEach((s) => { tapsToday[s.team_member_id] = (tapsToday[s.team_member_id] || 0) + 1; });
  const leaderId = Object.keys(tapsToday).sort((a, b) => tapsToday[b] - tapsToday[a])[0];

  return (
    <div style={column}>
      <Header title="Team board" subtitle={report ? `Sales numbers as of ${fmtDate(report.report_date)}` : ""} />
      <div style={{ display: "flex", background: "#e2e8f5", borderRadius: 10, padding: 3, margin: "12px 12px 0" }}>
        {[["today", "Report day"], ["mtd", "Month to date"]].map(([k, t]) => (
          <button key={k} onClick={() => setMode(k)} aria-pressed={mode === k} style={{ flex: 1, padding: "9px 0", borderRadius: 8, border: 0, fontFamily: "inherit", fontSize: 14, fontWeight: mode === k ? 800 : 600, background: mode === k ? "#fff" : "transparent", color: mode === k ? NAVY : GRAY, cursor: "pointer" }}>{t}</button>
        ))}
      </div>
      <ErrorBox error={error} />
      {report === undefined && <div style={{ ...cardStyle, color: GRAY }}>Loading…</div>}
      {report === null && !error && <div style={{ ...cardStyle, color: GRAY }}>No sales report has been loaded yet.</div>}
      {d && <>
        <div style={{ ...cardStyle, borderTop: `5px solid ${YELLOW}` }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: GRAY, letterSpacing: ".05em" }}>STORE {mode === "today" ? "REPORT DAY" : "MONTH TO DATE"}</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: NAVY }}>{money(total)}</div>
          <div style={{ fontSize: 13, color: GRAY }}>Gross profit {d[key].gp}%{mode === "mtd" ? ` · goal ${money(d.month.goal)}` : ""}</div>
        </div>
        <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
          {rows.map((p, i) => {
            const m = members.find((x) => x.name === first(p.name));
            const pct = total ? Math.round((p[key] / total) * 100) : 0;
            const star = m && m.id === leaderId;
            return (
              <div key={p.name} style={{ padding: "12px 14px", borderTop: i ? `1px solid ${LINE}` : 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <PersonDot member={m || { name: first(p.name), color: GRAY }} size={30} />
                  <span style={{ fontWeight: 800, color: NAVY, flex: 1, fontSize: 15 }}>{first(p.name)}</span>
                  {star && <span style={{ background: YELLOW, color: NAVY, fontSize: 11, fontWeight: 800, padding: "3px 8px", borderRadius: 999 }}>Challenge leader today</span>}
                  <span style={{ fontWeight: 800, fontSize: 15 }}>{money(p[key])}</span>
                </div>
                <div style={{ height: 8, borderRadius: 5, background: "#e9eaf2", marginTop: 8, overflow: "hidden" }}><div style={{ width: `${Math.max(pct, p[key] > 0 ? 2 : 0)}%`, height: "100%", background: (m && m.color) || NAVY }} /></div>
                <div style={{ fontSize: 12, color: GRAY, marginTop: 4 }}>{pct}% of the store · GP {p[key === "today" ? "todayGp" : "mtdGp"]}%</div>
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: 12, color: GRAY, textAlign: "center", padding: "10px 14px 0" }}>Numbers come from the daily Sales Team report. "Challenge leader" counts items tapped sold in the app today.</div>
      </>}
    </div>
  );
}
