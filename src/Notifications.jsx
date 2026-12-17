import { useState } from "react";
import { Top } from "./MoreScreen";
import useNotifications from "./useNotifications";
import { NAVY, RED, YELLOW, GREEN, GRAY, column } from "./ui";

const SHADOW = "0 1px 3px rgba(10,0,148,.14)";
const TONE = { task: ["#fde8e8", RED], call: ["#e8ecf8", NAVY], warn: ["#fff4d1", "#9a6a00"], fuel: ["#fff4d1", "#9a6a00"], engine: ["#fde8e8", RED], drop: ["#e3f4ea", "#0F7B3E"] };
const ICON = {
  task: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 12l3 3 5-6" /></>,
  call: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />,
  warn: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  fuel: <><path d="M6 20V6a2 2 0 012-2h5a2 2 0 012 2v14" /><path d="M4 20h13M15 9h2a2 2 0 012 2v5a1.5 1.5 0 003 0V9l-3-3" /></>,
  engine: <><path d="M5 9h3l2-2h4l2 2h3v7H5z" /><path d="M3 12v3M21 12v3" /></>,
  drop: <><path d="M3 17h2m14 0h2M5 17l1-5h12l1 5" /><circle cx="8" cy="17" r="1.6" /><circle cx="16" cy="17" r="1.6" /></>,
};

export function BellIcon({ size = 26 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 17V11a6 6 0 0112 0v6l2 2H4z" /><path d="M10 21h4" /></svg>;
}

// Bell with a red number, shown in the top corner
export function Bell({ overdue, neglected, onOpen }) {
  const { unread } = useNotifications({ overdue, neglected });
  return (
    <button onClick={onOpen} aria-label={unread ? `${unread} notifications` : "Notifications"} style={{ position: "relative", width: 44, height: 44, background: "none", border: 0, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <BellIcon />
      {unread > 0 && <span style={{ position: "absolute", top: 2, right: 0, minWidth: 20, height: 20, padding: "0 5px", boxSizing: "border-box", borderRadius: 10, background: "#d9261c", color: "#fff", border: `2px solid ${NAVY}`, fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>{unread > 99 ? "99+" : unread}</span>}
    </button>
  );
}

export default function Notifications({ overdue, neglected, onBack, go }) {
  const { items, unread, markRead, markAll } = useNotifications({ overdue, neglected });
  const [filter, setFilter] = useState("All");
  const groups = ["All", "Tasks", "Cars", "Customers"];
  const shown = items.filter((i) => filter === "All" || i.group === filter);
  const open = (i) => { markRead(i.id); go(i.go); };
  return (
    <div>
      <Top title="Notifications" onBack={onBack} right={unread > 0 && <button onClick={markAll} style={{ background: "none", border: 0, color: "#fff", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", padding: "8px 2px" }}>Mark all read</button>} />
      <div style={{ ...column, padding: "12px 16px 24px" }}>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
          {groups.map((g) => {
            const n = items.filter((i) => g === "All" || i.group === g).length;
            const on = filter === g;
            return <button key={g} onClick={() => setFilter(g)} style={{ flex: "none", minHeight: 40, padding: "0 14px", borderRadius: 20, border: 0, boxShadow: on ? "none" : SHADOW, background: on ? NAVY : "#fff", color: on ? "#fff" : NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>{g} <span style={{ opacity: .7 }}>{n}</span></button>;
          })}
        </div>
        {shown.length === 0
          ? <div style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, padding: 20, marginTop: 12, color: GRAY, fontSize: 15, textAlign: "center" }}>All clear. Nothing needs you right now.</div>
          : <div style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, overflow: "hidden", marginTop: 12 }}>
            {shown.map((i, k) => {
              const [bg, c] = TONE[i.kind] || TONE.call;
              return <button key={i.id} onClick={() => open(i)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 64, padding: "10px 14px", background: "#fff", border: 0, borderTop: k ? "1px solid #eef2f9" : 0, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
                <span style={{ width: 8, height: 8, borderRadius: 4, background: i.unread ? RED : "transparent", flex: "none" }} />
                <span style={{ width: 40, height: 40, borderRadius: 12, background: bg, color: c, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[i.kind]}</svg>
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 15, fontWeight: i.unread ? 800 : 600, color: NAVY }}>{i.title}</span>
                  <span style={{ display: "block", fontSize: 13, color: GRAY, marginTop: 2 }}>{i.sub}</span>
                </span>
                {i.time && <span style={{ fontSize: 12, fontWeight: 700, color: GRAY }}>{i.time}</span>}
              </button>;
            })}
          </div>}
        <div style={{ marginTop: 14, fontSize: 13, color: GRAY, textAlign: "center", lineHeight: 1.4 }}>Alerts for the whole team also post to Teams. Phone alerts come once the app is installed on your phone.</div>
      </div>
    </div>
  );
}
