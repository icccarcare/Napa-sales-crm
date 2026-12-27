import { useState, useEffect } from "react";

const SHOP = { lat: 33.3968, lng: -96.9606 }; // Pilot Point, TX
const WORDS = (c) => c === 0 ? "Clear" : c <= 2 ? "Partly cloudy" : c === 3 ? "Cloudy" : c <= 48 ? "Foggy" : c <= 67 ? "Rain" : c <= 77 ? "Snow or ice" : c <= 82 ? "Rain showers" : c <= 86 ? "Snow showers" : "Thunderstorms";
const hourText = (h) => `${h % 12 || 12} ${h >= 12 ? "PM" : "AM"}`;

// Today's weather for Pilot Point from Open-Meteo (free, no account). Quietly returns null if it can't load.
export default function useWeather() {
  const [w, setW] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () => {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${SHOP.lat}&longitude=${SHOP.lng}&current=temperature_2m,weather_code&hourly=precipitation_probability&temperature_unit=fahrenheit&timezone=America%2FChicago&forecast_days=1`;
      fetch(url).then((r) => r.json()).then((d) => {
        if (!live || !d.current) return;
        const now = new Date(d.current.time).getHours();
        const hours = d.hourly.time.map((t, i) => ({ h: new Date(t).getHours(), p: d.hourly.precipitation_probability[i] }));
        const rainAt = hours.find((x) => x.h > now && x.p >= 50);
        const rainNow = d.current.weather_code >= 51 && d.current.weather_code <= 99;
        setW({
          temp: Math.round(d.current.temperature_2m),
          code: d.current.weather_code,
          words: WORDS(d.current.weather_code),
          tip: rainNow ? "Rain now. Take a rain jacket." : rainAt ? `Rain likely around ${hourText(rainAt.h)}. Plan indoor stops last.` : "No rain expected today.",
        });
      }).catch(() => {});
    };
    load();
    const timer = setInterval(load, 15 * 60 * 1000); // keep the weather (and the screen effects) fresh
    return () => { live = false; clearInterval(timer); };
  }, []);
  return w;
}
