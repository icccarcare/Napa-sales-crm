import { useState, useEffect, useMemo } from "react";
import useDeliveries, { timeText } from "./useDeliveries";
import useCalls, { callTime } from "./useCalls";
import { NAVY, RED, YELLOW, GREEN, GRAY, fmtDate, column } from "./ui";

const SHADOW = "0 1px 3px rgba(10,0,148,.14)";
const AMBER = "#9a6a00";

// True on tablets and computers; the phone layout is used below this width
export function useWide() {
  const q = "(min-width: 900px)";
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setWide(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return wide;
}

const Svg = ({ children, size = 20 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const NavIcon = () => <Svg><path d="M12 3l7 17-7-4-7 4z" /></Svg>;
const PhoneIcon = () => <Svg><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" /></Svg>;

const circle = { width: 44, height: 44, borderRadius: 22, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", textDecoration: "none", border: 0, fontFamily: "inherit", cursor: "pointer", padding: 0 };

// Days since the last visit or call, or null if there never was one
export const daysSinceContact = (c) => {
  const last = c.lastVisit && c.lastCall ? (c.lastVisit > c.lastCall ? c.lastVisit : c.lastCall) : (c.lastVisit || c.lastCall || "");
  return last ? Math.floor((Date.now() - new Date(last + "T12:00:00")) / 86400000) : null;
};

function Chip({ on, onClick, children, color }) {
  return <button onClick={onClick} style={{ flex: "none", minHeight: 40, padding: "0 14px", borderRadius: 20, border: 0, boxShadow: on ? "none" : SHADOW, background: on ? (color || NAVY) : "#fff", color: on ? "#fff" : NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap" }}>{children}</button>;
}

function FilterSheet({ onClose, filters, setF, options, count, onReset }) {
  const Group = ({ title, children }) => <div style={{ marginTop: 18 }}><div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: GRAY, marginBottom: 8 }}>{title}</div><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{children}</div></div>;
  const pick = (key, val, off) => () => setF(key, filters[key] === val ? off : val);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(16,22,64,.45)", display: "flex", alignItems: "flex-end" }}>
      <div role="dialog" aria-label="Filters" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "88%", display: "flex", flexDirection: "column", background: "#f3f6fb", borderRadius: "20px 20px 0 0", boxShadow: "0 -8px 30px rgba(0,0,0,.25)" }}>
        <div style={{ padding: "10px 18px 0" }}>
          <div style={{ width: 44, height: 5, borderRadius: 3, background: "#c8d3e8", margin: "0 auto 10px" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: NAVY }}>Filters</div>
            <button onClick={onReset} style={{ background: "none", border: 0, color: RED, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", padding: 8 }}>Reset</button>
          </div>
        </div>
        <div style={{ overflowY: "auto", padding: "0 18px 12px", flex: 1 }}>
          <Group title="Town">{options.towns.map((t) => <Chip key={t} on={filters.town === t} onClick={() => setF("town", t)}>{t}</Chip>)}</Group>
          <Group title="Priority">{options.priorities.map((p) => <Chip key={p} on={filters.pri === p} onClick={pick("pri", p, "All")}>{p}</Chip>)}</Group>
          <Group title="Status">{options.statuses.map((s) => <Chip key={s} on={filters.sts === s} onClick={pick("sts", s, "")}>{s}</Chip>)}</Group>
          <Group title="Rep">{["Everyone", ...options.reps].map((r) => <Chip key={r} on={(filters.rep || "Everyone") === r} onClick={() => setF("rep", r === "Everyone" ? "" : r)}>{r}</Chip>)}</Group>
          <Group title="Monthly spend">{options.tiers.map((t) => <Chip key={t.label} on={filters.spend === t.value} color={t.color} onClick={pick("spend", t.value, null)}><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 4, background: filters.spend === t.value ? "#fff" : t.dot, marginRight: 6 }} />{t.label}</Chip>)}</Group>
          <Group title="Sort by">{options.sorts.map(([v, l]) => <Chip key={v} on={filters.sort === v} onClick={() => setF("sort", v)}>{l}</Chip>)}</Group>
        </div>
        <div style={{ padding: "10px 18px calc(env(safe-area-inset-bottom) + 14px)", background: "#f3f6fb" }}>
          <button onClick={onClose} style={{ width: "100%", minHeight: 54, borderRadius: 14, border: 0, background: YELLOW, color: NAVY, fontWeight: 800, fontSize: 17, fontFamily: "inherit", cursor: "pointer", boxShadow: "0 3px 0 #c9a200" }}>Show {count} account{count === 1 ? "" : "s"}</button>
        </div>
      </div>
    </div>
  );
}

// Small box to type a missing phone number
function PhoneSheet({ c, onClose, onSave }) {
  const [v, setV] = useState("");
  const digits = v.replace(/\D/g, "");
  const ok = digits.length >= 7;
  const save = () => { if (!ok) return; onSave(digits.length === 10 ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` : v.trim()); };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(16,22,64,.45)", display: "flex", alignItems: "flex-end" }}>
      <div role="dialog" aria-label="Add phone number" onClick={(e) => e.stopPropagation()} style={{ width: "100%", background: "#f3f6fb", borderRadius: "20px 20px 0 0", padding: "10px 18px calc(env(safe-area-inset-bottom) + 18px)", boxShadow: "0 -8px 30px rgba(0,0,0,.25)" }}>
        <div style={{ width: 44, height: 5, borderRadius: 3, background: "#c8d3e8", margin: "0 auto 12px" }} />
        <div style={{ fontSize: 20, fontWeight: 800, color: NAVY }}>Add a phone number</div>
        <div style={{ fontSize: 14, color: GRAY, marginTop: 2 }}>{c.name}</div>
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} type="tel" inputMode="tel" autoFocus placeholder="940-555-1234" style={{ width: "100%", boxSizing: "border-box", marginTop: 14, height: 54, borderRadius: 14, border: "1.5px solid #c8d3e8", background: "#fff", padding: "0 16px", fontSize: 20, fontWeight: 700, color: NAVY, fontFamily: "inherit", outline: "none" }} />
        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
          <button onClick={onClose} style={{ flex: 1, minHeight: 52, borderRadius: 14, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 16, fontFamily: "inherit", cursor: "pointer" }}>Cancel</button>
          <button onClick={save} disabled={!ok} style={{ flex: 2, minHeight: 52, borderRadius: 14, border: 0, background: ok ? YELLOW : "#e6e9f2", color: ok ? NAVY : "#9aa3bd", fontWeight: 800, fontSize: 17, fontFamily: "inherit", cursor: ok ? "pointer" : "default", boxShadow: ok ? "0 3px 0 #c9a200" : "none" }}>Save number</button>
        </div>
      </div>
    </div>
  );
}

// The phone Accounts screen: search, quick chips, clean rows with Navigate and Call
export default function AccountsPhone({ list, counts, chip, setChip, search, setSearch, focusSearch, setFocusSearch, filters, setF, options, onReset, onPeek, onOpen, onSavePhone, navUrl, tierOf, needs, showMine }) {
  const [sheet, setSheet] = useState(false);
  const [phoneFor, setPhoneFor] = useState(null);
  const drops = useDeliveries(null, 40);
  const calls = useCalls(null, 300);
  const todayStr = new Date().toDateString();
  const deliveredAt = useMemo(() => { const m = {}; drops.forEach((d) => { if (new Date(d.arrived_at).toDateString() === todayStr && !m[d.customer_id]) m[d.customer_id] = timeText(d.arrived_at); }); return m; }, [drops, todayStr]);
  const calledAt = useMemo(() => { const m = {}; calls.forEach((c) => { if (c.customer_id && new Date(c.called_at).toDateString() === todayStr && !m[c.customer_id]) m[c.customer_id] = `${c.direction === "in" ? "Called in" : "We called"} ${callTime(c.called_at)}`; }); return m; }, [calls, todayStr]);

  const status = (c) => {
    if (c.isStocking && (c.inventory || []).some((i) => i.currentStock < i.parLevel)) return ["Reorder needed", RED];
    if (c.nextFollowUp) {
      const days = Math.ceil((new Date(c.nextFollowUp + "T12:00:00") - new Date()) / 86400000);
      if (days < 0) return [`Follow-up overdue since ${fmtDate(c.nextFollowUp).replace(/, \d{4}$/, "")}`, RED];
      if (days === 0) return ["Follow-up due today", AMBER];
    }
    if (deliveredAt[c.id]) return [`Delivered today ${deliveredAt[c.id]}`, GREEN];
    if (calledAt[c.id]) return [calledAt[c.id], NAVY];
    const d = daysSinceContact(c);
    if (needs.has(c.id)) return [d == null ? "Never contacted" : `${d} days since contact`, AMBER];
    if (d != null) return [d === 0 ? "Contacted today" : `Contacted ${d} day${d === 1 ? "" : "s"} ago`, GRAY];
    return ["No visit logged", GRAY];
  };

  const active = [];
  if (filters.town !== "All Towns") active.push([filters.town, () => setF("town", "All Towns")]);
  if (filters.pri !== "All") active.push([`${filters.pri} priority`, () => setF("pri", "All")]);
  if (filters.sts) active.push([filters.sts, () => setF("sts", "")]);
  if (filters.rep) active.push([filters.rep, () => setF("rep", "")]);
  if (filters.spend !== null) active.push([tierOf(filters.spend).label, () => setF("spend", null)]);
  const sortLabel = (options.sorts.find(([v]) => v === filters.sort) || [0, "Spend"])[1];

  return (
    <div style={{ ...column, padding: "14px 16px 24px" }}>
      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, height: 48, padding: "0 14px", borderRadius: 14, background: "#fff", boxShadow: SHADOW }}>
          <span style={{ color: GRAY, display: "flex" }}><Svg><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></Svg></span>
          <input value={search} onChange={(e) => setSearch(e.target.value)} autoFocus={focusSearch} onBlur={() => setFocusSearch(false)} placeholder="Search name, town, phone" style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", fontSize: 16, fontFamily: "inherit", color: NAVY }} />
          {search && <button onClick={() => setSearch("")} aria-label="Clear search" style={{ border: 0, background: "none", color: GRAY, fontSize: 20, cursor: "pointer", padding: 4 }}>×</button>}
        </div>
        <button onClick={() => setSheet(true)} aria-label="Filters" style={{ position: "relative", width: 48, height: 48, borderRadius: 14, border: 0, background: "#fff", boxShadow: SHADOW, color: NAVY, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
          <Svg><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></Svg>
          {active.length > 0 && <span style={{ position: "absolute", top: -5, right: -5, minWidth: 20, height: 20, borderRadius: 10, background: RED, color: "#fff", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 5px", boxSizing: "border-box" }}>{active.length}</span>}
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, overflowX: "auto", margin: "12px -16px 0", padding: "2px 16px 4px", scrollbarWidth: "none" }}>
        <Chip on={chip === "all"} onClick={() => setChip("all")}>All {counts.all}</Chip>
        <Chip on={chip === "needs"} onClick={() => setChip("needs")}>Needs attention {counts.needs}</Chip>
        {showMine && <Chip on={chip === "mine"} onClick={() => setChip("mine")}>Mine {counts.mine}</Chip>}
        <Chip on={chip === "stocking"} onClick={() => setChip("stocking")}>Stocking {counts.stocking}</Chip>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
        {active.map(([t, off]) => <button key={t} onClick={off} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, padding: "0 12px", borderRadius: 17, border: 0, background: "#e8ecf8", color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>{t} <span style={{ fontSize: 16, lineHeight: 1 }}>×</span></button>)}
        <button onClick={() => setSheet(true)} style={{ marginLeft: "auto", background: "none", border: 0, color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer", padding: "6px 0" }}>{list.length} shown · ↕ {sortLabel}</button>
      </div>

      <div style={{ marginTop: 10, background: "#fff", borderRadius: 16, boxShadow: SHADOW, overflow: "hidden" }}>
        {list.length === 0 && <div style={{ padding: 28, textAlign: "center", color: GRAY }}><div style={{ fontWeight: 800, fontSize: 17, color: NAVY }}>No accounts found</div><div style={{ marginTop: 4, fontSize: 14 }}>Try a different search or clear the filters.</div></div>}
        {list.map((c, i) => {
          const [text, color] = status(c);
          const t = tierOf(c.monthlySpend);
          const url = navUrl(c);
          return (
            <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 12px 12px 14px", borderTop: i ? "1px solid #eef2f9" : 0 }}>
              <button onClick={() => onPeek(c)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "flex-start", gap: 10, background: "none", border: 0, padding: 0, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
                <span title={t.label} style={{ width: 10, height: 10, borderRadius: 5, background: t.dot, flex: "none", marginTop: 7 }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 16, fontWeight: 800, color: NAVY, lineHeight: 1.25 }}>{c.name}{c.isStocking ? " · Stocking" : ""}</span>
                  <span style={{ display: "block", fontSize: 13, color: GRAY, marginTop: 1 }}>{[c.type, c.town].filter(Boolean).join(" · ")}</span>
                  <span style={{ display: "block", fontSize: 13, fontWeight: 800, color, marginTop: 2 }}>{text}</span>
                </span>
              </button>
              {url
                ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Navigate to ${c.name}`} style={{ ...circle, background: "#fff", border: `2px solid ${NAVY}`, color: NAVY }}><NavIcon /></a>
                : <button onClick={() => onOpen(c)} aria-label={`Add an address for ${c.name}`} title="Add an address" style={{ ...circle, background: "#fff", border: "2px dashed #b6c0d8", color: "#8a95b3", fontSize: 22, fontWeight: 700 }}>+</button>}
              {c.phone
                ? <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} style={{ ...circle, background: NAVY, color: "#fff" }}><PhoneIcon /></a>
                : <button onClick={() => setPhoneFor(c)} aria-label={`Add a phone number for ${c.name}`} title="Add a phone number" style={{ ...circle, background: "#eef1f8", border: "2px dashed #b6c0d8", color: "#8a95b3" }}><PhoneIcon /></button>}
            </div>
          );
        })}
      </div>
      {phoneFor && <PhoneSheet c={phoneFor} onClose={() => setPhoneFor(null)} onSave={(v) => { onSavePhone(phoneFor, v); setPhoneFor(null); }} />}
      {sheet && <FilterSheet onClose={() => setSheet(false)} filters={filters} setF={setF} options={options} count={list.length} onReset={onReset} />}
    </div>
  );
}
