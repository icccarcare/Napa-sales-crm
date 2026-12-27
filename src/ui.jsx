import { createContext, useContext } from "react";
import logo from "./assets/logo.png";

export const NAVY = "#0A0094";
export const RED = "#cc0000";
export const YELLOW = "#FFC836";
export const PANEL = "#f3f6fb";
export const BODY = "#2a3550";
export const GOLD_LIGHT = "#fff4d1";
export const GREEN = "#16a34a";
export const GREEN_LIGHT = "#dcfce7";
export const GRAY = "#64748b";
export const LINE = "#dde5f4";
export const FONT = "'Trebuchet MS','Segoe UI',sans-serif";

export const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; // closed Sundays
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// Local calendar date (not UTC), so an evening visit stays on today
export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fmtDate = (iso) => {
  if (!iso) return "";
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
};
export const fmtTime = (ts) => (ts ? new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "");
export const fmtDuration = (m) => (m == null ? "" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr ${m % 60} min`);
export const minutesBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000));

// Shown when the new database tables have not been created yet
export function errorText(e) {
  const m = String(e?.message || e);
  if (/PGRST205|42P01|schema cache|does not exist/i.test(`${e?.code} ${m}`))
    return "The new Route and Visit tables are not set up yet. Run supabase/04_route_and_visits.sql in the Supabase SQL Editor, then try again.";
  return m;
}

// Supplies the logo and the "go home" action to every screen header
export const HomeContext = createContext({ goHome: () => {} });

export function HomeLogo({ onClick }) {
  const { goHome } = useContext(HomeContext);
  return (
    <button onClick={onClick || goHome} aria-label="Home" title="Home" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", flexShrink: 0, display: "flex" }}>
      <img src={logo} alt="Pilot Point Auto Parts NAPA" style={{ height: 38, width: "auto" }} />
    </button>
  );
}

export function Header({ title, subtitle, onBack, onHome, right }) {
  const { menu } = useContext(HomeContext);
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 20, background: NAVY, color: "#fff", borderBottom: `4px solid ${YELLOW}`, padding: "calc(env(safe-area-inset-top) + 9px) 12px 9px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <HomeLogo onClick={onHome} />
        {menu}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
        {onBack && <button onClick={onBack} aria-label="Back" style={{ background: "rgba(255,255,255,.15)", border: 0, color: "#fff", fontSize: 22, width: 38, height: 38, borderRadius: 10, cursor: "pointer" }}>‹</button>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 17, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: "#cbd5e1" }}>{subtitle}</div>}
        </div>
        {right}
      </div>
    </div>
  );
}

export function BigButton({ children, onClick, color = RED, text = "#fff", outline, disabled, style }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ width: "100%", padding: "14px 16px", borderRadius: 12, fontSize: 16, fontWeight: 800, fontFamily: "inherit", border: outline ? `2px solid ${color}` : 0, background: outline ? "#fff" : color, color: outline ? color : text, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1, ...style }}>{children}</button>
  );
}

export function Chip({ children, active, color = NAVY, onClick }) {
  return (
    <button onClick={onClick} style={{ whiteSpace: "nowrap", flexShrink: 0, padding: "7px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, fontFamily: "inherit", border: 0, background: active ? color : "#e2e8f5", color: active ? "#fff" : BODY, cursor: "pointer" }}>{children}</button>
  );
}

export const STATUS = {
  none: { t: "Not Started", bg: "#e8ecf8", c: NAVY, pin: NAVY, pinText: "#fff" },
  active: { t: "In Progress", bg: GOLD_LIGHT, c: "#7a5200", pin: YELLOW, pinText: NAVY },
  done: { t: "Done", bg: GREEN_LIGHT, c: "#166534", pin: GREEN, pinText: "#fff" },
};
export const visitStatus = (v) => (!v ? "none" : v.status === "completed" ? "done" : "active");
export function StatusBadge({ status }) {
  const s = STATUS[status];
  return <span style={{ background: s.bg, color: s.c, fontSize: 12, fontWeight: 800, padding: "3px 8px", borderRadius: 6, whiteSpace: "nowrap" }}>{s.t}</span>;
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div style={{ margin: "10px 12px", padding: 12, borderRadius: 10, background: "#fde8e8", border: `1.5px solid ${RED}`, fontSize: 14, color: "#7f0000" }}>
      {errorText(error)}
      {onRetry && <div style={{ marginTop: 8 }}><Chip active color={RED} onClick={onRetry}>Try again</Chip></div>}
    </div>
  );
}

export const searchStyle = { width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: 10, border: "1.5px solid #c8d3e8", fontSize: 16, fontFamily: "inherit", background: "#fff" };
export const cardStyle = { background: "#fff", borderRadius: 12, border: `1.5px solid ${LINE}`, margin: "10px 12px 0", padding: 12 };
export const column = { maxWidth: 640, margin: "0 auto" };

// Simple line icons (same look as the design mockups)
const ICONS = {
  home: <><path d="M4 11l8-7 8 7" /><path d="M6 10v10h12V10" /><path d="M10 20v-6h4v6" /></>,
  accounts: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
  route: <><path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z" /><path d="M9 4v14M15 6v14" /></>,
  tasks: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 12l3 3 5-6" /></>,
  phone: <><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" /></>,
  navigate: <><path d="M12 3l7 17-7-4-7 4z" /></>,
  visit: <><path d="M4 20V8l8-4 8 4v12" /><path d="M9 20v-6h6v6" /></>,
  shelf: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  warn: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  back: <><path d="M15 6l-6 6 6 6" /></>,
  chevron: <><path d="M9 6l6 6-6 6" /></>,
  pencil: <><path d="M4 20l1-4L16 5l3 3L8 19z" /><path d="M14 7l3 3" /></>,
  clipboard: <><rect x="6" y="4" width="12" height="17" rx="2" /><path d="M9 4h6v3H9zM9 12h6M9 16h4" /></>,
  bars: <><path d="M5 20v-7M12 20V5M19 20v-10" /></>,
  truck: <><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17" r="1.8" /><circle cx="17" cy="17" r="1.8" /></>,
  pin: <><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></>,
  flag: <><path d="M6 21V4M6 5h11l-2 4 2 4H6" /></>,
  people: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.4" /><path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M15 14.5c3 0 6 1.5 6 5.5" /></>,
  tag: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.3" /></>,
  fuel: <><path d="M5 21V5a2 2 0 012-2h6a2 2 0 012 2v16M5 21h10M15 9h2a2 2 0 012 2v6a1.5 1.5 0 003 0V9l-3-3M7 8h6" /></>,
  engine: <><path d="M5 8h3l2-2h5v2h2v3h2v5h-2v2h-4l-2 2H8l-1-2H5zM2 11v4" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>,
  callin: <><path d="M5 5h3l1.5 4-2 1.2a9 9 0 004 4L13 12.5l4 1.5v3a1.8 1.8 0 01-2 1.8A13 13 0 013.2 7 1.8 1.8 0 015 5zM20 4l-5 5M15 4v5h5" /></>,
  callout: <><path d="M5 5h3l1.5 4-2 1.2a9 9 0 004 4L13 12.5l4 1.5v3a1.8 1.8 0 01-2 1.8A13 13 0 013.2 7 1.8 1.8 0 015 5zM15 8l5-5M15 3h5v5" /></>,
  personplus: <><circle cx="10" cy="8" r="3.5" /><path d="M3 20c0-3.6 3-6 7-6s7 2.4 7 6M19 6v6M16 9h6" /></>,
  store: <><path d="M4 9l1-5h14l1 5M4 9v11h16V9M4 9c0 2 3.5 2 4 0 .5 2 3.5 2 4 0 .5 2 3.5 2 4 0 .5 2 4 2 4 0M10 20v-5h4v5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>,
  more: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
};
export function Icon({ name, size = 24 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>;
}

export function BottomNav({ tab, setTab }) {
  // Screens opened from More still light up the More button
  const active = ["sales", "cars", "team", "log", "deliveries", "ticket", "trip", "deliveryReport", "more"].includes(tab) ? "more" : tab;
  return (
    <nav style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 60, background: NAVY, borderTop: `2px solid ${YELLOW}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div style={{ ...column, display: "flex" }}>
        {[["home", "Home"], ["accounts", "Accounts"], ["route", "Route"], ["tasks", "Tasks"], ["more", "More"]].map(([k, label]) => {
          const on = active === k;
          return (
            <button key={k} onClick={() => { setTab(k); window.scrollTo(0, 0); }} aria-current={on ? "page" : undefined} style={{ position: "relative", flex: 1, minHeight: 56, padding: "7px 0 8px", border: 0, background: "none", cursor: "pointer", fontFamily: "inherit", color: on ? YELLOW : "rgba(255,255,255,.72)", fontWeight: on ? 800 : 600, fontSize: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
              {on && <span style={{ position: "absolute", top: 0, left: "28%", right: "28%", height: 3, borderRadius: "0 0 3px 3px", background: YELLOW }} />}
              <Icon name={k} />{label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
