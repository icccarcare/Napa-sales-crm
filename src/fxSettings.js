import { useState, useEffect } from "react";

// Per-phone switches for the screen effects. Both default to on.
const KEY = { weather: "fx_weather", snow: "fx_snow" };
export const isDecember = () => new Date().getMonth() === 11;
const read = (k) => { try { return localStorage.getItem(k) !== "0"; } catch { return true; } };
export function setFx(name, on) {
  try { localStorage.setItem(KEY[name], on ? "1" : "0"); } catch { /* ignore */ }
  window.dispatchEvent(new Event("fx-change"));
}
export default function useFxSettings() {
  const [s, setS] = useState(() => ({ weather: read(KEY.weather), snow: read(KEY.snow) }));
  useEffect(() => {
    const f = () => setS({ weather: read(KEY.weather), snow: read(KEY.snow) });
    window.addEventListener("fx-change", f);
    return () => window.removeEventListener("fx-change", f);
  }, []);
  return s;
}
