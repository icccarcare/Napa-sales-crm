import shield from "./assets/napa-shield.png";

// Small drawn illustrations for the Home banners (kept as SVG so they stay sharp and light)
export function SunsetArt() {
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#060a63" /><stop offset=".45" stopColor="#1b2aa8" /><stop offset=".72" stopColor="#6a56c4" /><stop offset="1" stopColor="#f08a3c" /></linearGradient>
        <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff6c8" /><stop offset=".25" stopColor="#ffd34a" /><stop offset="1" stopColor="#ffb02e" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="190" fill="url(#sky)" />
      <circle cx="285" cy="92" r="70" fill="url(#sun)" />
      <circle cx="285" cy="92" r="13" fill="#fff3b0" />
      <path d="M150 190V128l30-18 22 14 36-30 30 20 28-16 64 32v60z" fill="#1a2a86" opacity=".85" />
      <path d="M90 190v-42l40-24 28 20 40-34 38 28 26-16 98 36v32z" fill="#0b1470" />
      <path d="M0 190v-30l60-14 70 22 70-12 90 16 70-8v26z" fill="#050b55" />
    </svg>
  );
}

export function WeatherArt({ words = "" }) {
  const w = String(words).toLowerCase();
  const rain = /rain|storm|shower|drizzle/.test(w), cloudy = /cloud|overcast|fog/.test(w);
  return (
    <svg width="54" height="46" viewBox="0 0 54 46" aria-hidden="true">
      {!rain && !(cloudy && !/partly|mostly clear/.test(w)) && <><circle cx="21" cy="17" r="9" fill="#ffcf3a" /><g stroke="#ffcf3a" strokeWidth="2.4" strokeLinecap="round"><path d="M21 2v4M21 28v4M6 17h4M32 17h4M10.5 6.5l2.8 2.8M29.2 24.7l2.8 2.8M10.5 27.5l2.8-2.8M29.2 9.3l2.8-2.8" /></g></>}
      <path d="M16 40h24a8 8 0 000-16 11 11 0 00-21-3 8.5 8.5 0 00-3 19z" fill="#f4f7ff" />
      {rain && <g stroke="#7db4ff" strokeWidth="2.4" strokeLinecap="round"><path d="M20 42l-2 4M28 42l-2 4M36 42l-2 4" /></g>}
    </svg>
  );
}

export function VanArt() {
  return (
    <svg viewBox="0 0 170 90" style={{ position: "absolute", right: 0, bottom: 0, height: "100%", width: "auto" }} aria-hidden="true">
      <defs><linearGradient id="van" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f66e8" /><stop offset="1" stopColor="#0b2a9c" /></linearGradient></defs>
      <path d="M30 90V30q0-12 12-14l78-10q22-3 40 14v70z" fill="url(#van)" />
      <path d="M44 34h46v26H44z" fill="#9dc4ff" opacity=".55" />
      <path d="M30 70h140" stroke="#FFC836" strokeWidth="5" />
      <image href={shield} x="104" y="26" width="42" height="41" />
      <path d="M30 28q0-12 12-14" stroke="#7aa8ff" strokeWidth="2" fill="none" />
    </svg>
  );
}

export function PhoneArt() {
  return (
    <svg viewBox="0 0 170 100" style={{ position: "absolute", right: 0, bottom: 0, height: "100%", width: "auto" }} aria-hidden="true">
      <defs><linearGradient id="ph" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2c63e0" /><stop offset="1" stopColor="#0a1c7a" /></linearGradient></defs>
      <path d="M20 40c0-18 22-28 52-24l30 5c8 2 10 10 4 14l-30 4z" fill="url(#ph)" />
      <path d="M60 42h98v52H60z" fill="url(#ph)" />
      <rect x="92" y="14" width="64" height="34" rx="5" fill="#0a1560" stroke="#5b8bff" strokeWidth="1.5" />
      <image href={shield} x="108" y="18" width="30" height="28" />
      <g fill="#7aa8ff">{[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={72 + c * 20} y={56 + r * 9} width="14" height="6" rx="2" />))}</g>
    </svg>
  );
}

export function CalendarArt() {
  return (
    <svg viewBox="0 0 150 100" style={{ position: "absolute", right: 0, top: 0, height: "100%", width: "auto" }} aria-hidden="true">
      <g transform="rotate(-8 90 60)">
        <rect x="40" y="18" width="104" height="88" rx="6" fill="#fff6ea" />
        <rect x="40" y="18" width="104" height="14" fill="#e8e0d4" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={50 + i * 11} y="10" width="5" height="16" rx="2.5" fill="#2a2a2a" />)}
        <g stroke="#e5d6c0" strokeWidth="1">{[44, 56, 68, 80].map((y) => <path key={y} d={`M44 ${y}H140`} />)}</g>
        <circle cx="96" cy="64" r="26" fill="none" stroke="#c4161c" strokeWidth="3.5" />
        <text x="96" y="73" textAnchor="middle" fontSize="26" fontWeight="800" fontStyle="italic" fill="#c4161c" fontFamily="Arial, sans-serif">60+</text>
      </g>
    </svg>
  );
}
