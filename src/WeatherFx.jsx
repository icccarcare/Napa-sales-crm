import { useEffect, useRef } from "react";
import useWeather from "./useWeather";
import useFxSettings, { isDecember } from "./fxSettings";

// Snow, rain and thunderstorm effects drawn over the app. Taps pass straight through.
// Real weather picks the effect; in December "Holiday snow" fills in when the sky is dry.
const COL = 4, CAP = 24, PILE_K = 9; // snow drift grows to full height in about 4 minutes
const R = (a, b) => a + Math.random() * (b - a);

export default function WeatherFx({ off }) {
  const w = useWeather();
  const { weather, snow } = useFxSettings();
  const ref = useRef(null);
  const live = useRef({ mode: "clear", off: false });

  const code = w?.code;
  let mode = "clear";
  if (weather && code != null) {
    if (code >= 95) mode = "storm";
    else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) mode = "rain";
    else if ((code >= 71 && code <= 77) || code === 85 || code === 86) mode = "snow";
  }
  if (mode === "clear" && snow && isDecember()) mode = "snow";
  live.current.mode = mode;
  live.current.off = !!off;

  useEffect(() => {
    let reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* ignore */ }
    if (reduce) return undefined;
    const cv = ref.current;
    if (!cv) return undefined;
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, navH = 58, raf = 0, last = performance.now(), t = 0, smoothT = 0, frame = 0;
    let flakes = [], drops = [], ripples = [], pile = [], bump = [], flash = 0, flashT = 0, nextBolt = 5, queue = [];
    const resize = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * d; cv.height = H * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const n = Math.ceil(W / COL) + 1, old = pile;
      pile = new Array(n).fill(0);
      bump = Array.from({ length: n }, () => R(0, 1.6));
      old.forEach((v, i) => { if (i < n) pile[i] = v; });
    };
    const ground = () => H - navH;
    const newFlake = (top) => { const r = R(1, 3.4); return { x: R(0, W), y: top ? R(-20, -2) : R(0, H * 0.9), r, v: R(28, 60) + r * 6, ph: R(0, 6.28), s: R(0.6, 1.6) }; };
    const newDrop = (storm) => ({ x: R(-40, W + 40), y: R(-60, -5), len: R(11, 20), v: R(520, 760) * (storm ? 1.15 : 1), land: ground() - R(0, 22) });
    const landFlake = (f) => {
      const c = Math.max(0, Math.min(pile.length - 1, Math.floor(f.x / COL)));
      for (let j = -2; j <= 2; j++) { const i = c + j; if (i >= 0 && i < pile.length) pile[i] = Math.min(CAP, pile[i] + (0.5 - Math.abs(j) * 0.14) * f.r * 0.25 * PILE_K); }
    };
    const busy = () => flakes.length || drops.length || ripples.length || flash > 0 || pile.some((v) => v > 0.3);

    const step = (dt, mode) => {
      t += dt;
      const snowOn = mode === "snow", rainOn = mode === "rain" || mode === "storm";
      const wantF = snowOn ? Math.min(110, Math.round(W / 5)) : 0;
      const wantD = mode === "storm" ? 230 : mode === "rain" ? 130 : 0;
      while (flakes.length < wantF && Math.random() < 0.5) flakes.push(newFlake(true));
      while (drops.length < wantD) drops.push(newDrop(mode === "storm"));
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.y += f.v * dt; f.x += (Math.sin(t * f.s + f.ph) * 22 + 6) * dt;
        const c = Math.max(0, Math.min(pile.length - 1, Math.floor(f.x / COL)));
        if (f.y >= ground() - pile[c] - f.r || f.y > H) { if (f.y < H) landFlake(f); flakes.splice(i, 1); }
        else if (f.x > W + 10) f.x = -10;
      }
      if (!snowOn && flakes.length) flakes.length = Math.max(0, flakes.length - 1);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.y += d.v * dt; d.x -= d.v * 0.18 * dt;
        if (d.y >= d.land) {
          if (ripples.length < 40) ripples.push({ x: d.x, y: d.land, a: 0.5, r: 1 });
          if (rainOn && drops.length <= wantD) drops[i] = newDrop(mode === "storm"); else drops.splice(i, 1);
        }
      }
      for (let i = ripples.length - 1; i >= 0; i--) { const p = ripples[i]; p.r += 26 * dt; p.a -= 1.6 * dt; if (p.a <= 0) ripples.splice(i, 1); }
      smoothT += dt;
      if (smoothT > 0.4) { smoothT = 0; const p = pile.slice(); for (let i = 1; i < p.length - 1; i++) pile[i] = p[i - 1] * 0.2 + p[i] * 0.6 + p[i + 1] * 0.2; }
      if (!snowOn) { const m = (mode === "clear" ? 0.5 : 1.1) * dt; for (let i = 0; i < pile.length; i++) pile[i] = Math.max(0, pile[i] - m); }
      if (mode === "storm") {
        nextBolt -= dt;
        if (nextBolt <= 0) { queue = [[0, 0.3], [0.14, 0.12], [0.3, 0.4]]; nextBolt = R(5, 11); flashT = 0; }
      }
      flashT += dt;
      while (queue.length && flashT >= queue[0][0]) { flash = queue[0][1]; queue.shift(); }
      flash *= Math.pow(0.02, dt);
      if (flash < 0.01) flash = 0;
    };

    const draw = (mode) => {
      ctx.clearRect(0, 0, W, H);
      const g = ground();
      if (mode === "storm") { ctx.fillStyle = "rgba(4,4,40,.22)"; ctx.fillRect(0, 0, W, H); }
      if (mode === "rain" || mode === "storm") {
        const gr = ctx.createLinearGradient(0, g - 40, 0, g);
        gr.addColorStop(0, "rgba(150,190,255,0)"); gr.addColorStop(1, "rgba(150,190,255,.2)");
        ctx.fillStyle = gr; ctx.fillRect(0, g - 40, W, 40);
      }
      if (drops.length) {
        ctx.strokeStyle = "rgba(200,220,255,.5)"; ctx.lineWidth = 1.2; ctx.beginPath();
        for (const d of drops) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.len * 0.18, d.y - d.len); }
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(200,220,255,.6)"; ctx.lineWidth = 1;
      for (const p of ripples) { ctx.globalAlpha = Math.max(0, p.a); ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.35, 0, 0, 6.28); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(255,255,255,.92)";
      for (const f of flakes) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill(); }
      if (pile.some((v) => v > 0.3)) {
        ctx.beginPath(); ctx.moveTo(0, g + 3);
        for (let i = 0; i < pile.length; i++) ctx.lineTo(i * COL, g - (pile[i] > 0.3 ? pile[i] + bump[i] * Math.min(1, pile[i] / 6) : 0));
        ctx.lineTo(W, g + 3); ctx.closePath();
        const sg = ctx.createLinearGradient(0, g - CAP, 0, g + 3);
        sg.addColorStop(0, "#ffffff"); sg.addColorStop(1, "#cfd8ef");
        ctx.fillStyle = sg; ctx.fill();
      }
      if (flash > 0) { ctx.fillStyle = `rgba(225,232,255,${flash})`; ctx.fillRect(0, 0, W, H); }
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const { mode, off: hidden } = live.current;
      cv.style.visibility = hidden ? "hidden" : "visible";
      if (hidden) return;
      if (frame++ % 30 === 0) { const nav = document.querySelector("nav"); navH = nav ? nav.offsetHeight : 58; }
      if (mode === "clear" && !busy()) { if (frame % 30 === 1) ctx.clearRect(0, 0, W, H); return; }
      step(dt, mode);
      draw(mode);
    };
    resize();
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);

  return <canvas ref={ref} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 59 }} />;
}
