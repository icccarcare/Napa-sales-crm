
// Small drawn illustrations for the Home banners (kept as SVG so they stay sharp and light)
import sunImg from "./assets/banner-sun.jpg";
import vanImg from "./assets/banner-van.jpg";
import phoneImg from "./assets/banner-phone.jpg";
import calImg from "./assets/banner-cal.jpg";

// Hero background: navy sky with the sunrise-over-mountains photo along the top
export function SunsetArt() {
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,#0c1488 0%,#08106e 45%,#050a56 100%)" }}>
      <img src={sunImg} alt="" style={{ position: "absolute", top: 0, right: 0, width: "78%", height: 84, objectFit: "cover", objectPosition: "right top", WebkitMaskImage: "linear-gradient(to left,#000 55%,transparent), linear-gradient(to bottom,#000 55%,transparent)", maskImage: "linear-gradient(to left,#000 55%,transparent), linear-gradient(to bottom,#000 55%,transparent)", WebkitMaskComposite: "source-in", maskComposite: "intersect" }} />
    </div>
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

const photo = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "right center" };
export const VanArt = () => <img src={vanImg} alt="" aria-hidden="true" style={photo} />;
export const PhoneArt = () => <img src={phoneImg} alt="" aria-hidden="true" style={photo} />;
export const CalendarArt = () => <img src={calImg} alt="" aria-hidden="true" style={photo} />;
