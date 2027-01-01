import { useEffect, useRef } from "react";
import { feature, geoGraticule10, geoOrthographic, geoPath } from "./vendor.js";
import world from "./world.json";
import rough from "./world110.json";
import { distanceNm, point, ring } from "./geo.js";

const sharp = feature(world, world.objects.countries);
const quick = feature(rough, rough.objects.countries); // used while dragging, so the globe stays smooth
const clampLat = (v) => Math.max(-85, Math.min(85, v));

/* A draggable, zoomable globe drawn on a canvas */
export default function RangeMap({ airports, from, to, rings, onAirport }) {
  const canvas = useRef(null);
  const view = useRef({ lon: 24, lat: -12, k: 1, moving: false });
  const data = useRef({});
  data.current = { airports, from, to, rings, onAirport };
  const api = useRef({});

  useEffect(() => {
    const el = canvas.current, ctx = el.getContext("2d"), pointers = new Map();
    const projection = geoOrthographic().clipAngle(90).precision(0.4);
    const path = geoPath(projection, ctx);
    let w = 0, h = 0, frame = 0, settle = 0, start = null;

    const visible = (a) => {
      const v = view.current;
      const r = Math.PI / 180;
      return Math.sin(a.lat * r) * Math.sin(v.lat * r) + Math.cos(a.lat * r) * Math.cos(v.lat * r) * Math.cos((a.lon - v.lon) * r) > 0.05;
    };
    const shape = (geo, fill, stroke, width = 1) => {
      ctx.beginPath(); path(geo);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
    };
    const label = (a, fill) => {
      if (!a || !visible(a)) return;
      const [x, y] = projection(point(a));
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      const text = a.icao || a.iata;
      ctx.font = "600 11px Manrope, sans-serif";
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = "#fff"; ctx.fillRect(x - tw / 2, y - 27, tw, 16);
      ctx.fillStyle = "#0a1726"; ctx.textAlign = "center"; ctx.fillText(text, x, y - 15);
    };
    const draw = () => {
      frame = 0;
      const v = view.current, d = data.current;
      const radius = Math.min(w, h) * 0.46 * v.k;
      projection.rotate([-v.lon, -v.lat]).translate([w / 2, h / 2]).scale(radius);
      ctx.clearRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w / 2 - radius * 0.4, h / 2 - radius * 0.4, radius * 0.1, w / 2, h / 2, radius);
      glow.addColorStop(0, "#24405f"); glow.addColorStop(1, "#0b1a2c");
      shape({ type: "Sphere" }, glow, "#c9a35b66");
      shape(geoGraticule10(), null, "#ffffff12");
      shape(v.moving ? quick : sharp, "#07111e", "#7f93a8", 0.6);
      if (d.from) d.rings.forEach((r) => shape(ring(d.from, r.rangeNm), `${r.colour}1f`, r.colour, 2));
      if (d.from && d.to) {
        ctx.setLineDash([6, 5]);
        shape({ type: "LineString", coordinates: [point(d.from), point(d.to)] }, null, "#c9a35b", 2);
        ctx.setLineDash([]);
      }
      if (v.k >= 2) d.airports.forEach((a) => {
        if (a.rank > (v.k > 5 ? 1 : 0) || !visible(a)) return;
        const [x, y] = projection(point(a));
        if (x > 0 && y > 0 && x < w && y < h) { ctx.fillStyle = "#c3d1de"; ctx.fillRect(x - 2, y - 2, 4, 4); }
      });
      label(d.from, "#c9a35b");
      label(d.to, "#0a1726");
    };
    const render = () => { frame ||= requestAnimationFrame(draw); };
    const moving = () => {
      view.current.moving = true; render();
      clearTimeout(settle); settle = setTimeout(() => { view.current.moving = false; render(); }, 180);
    };
    const zoomBy = (f) => { view.current.k = Math.max(0.8, Math.min(14, view.current.k * f)); moving(); };
    const click = (x, y) => {
      const d = data.current;
      let best = null, gap = 12;
      [d.from, d.to, ...d.airports].forEach((a) => {
        if (!a || !visible(a) || (a !== d.from && a !== d.to && (view.current.k < 2 || a.rank > (view.current.k > 5 ? 1 : 0)))) return;
        const [px, py] = projection(point(a));
        if (Math.hypot(px - x, py - y) < gap) { best = a; gap = Math.hypot(px - x, py - y); }
      });
      if (best) return d.onAirport({ airport: best });
      const geo = projection.invert([x, y]);
      if (!geo || !d.from || Number.isNaN(geo[0])) return d.onAirport(null);
      const dist = distanceNm(d.from, { lon: geo[0], lat: geo[1] });
      const slack = (10 / projection.scale()) * 3440;
      d.onAirport(d.rings.map((r) => ({ ring: r, off: Math.abs(r.rangeNm - dist) })).filter((r) => r.off < slack).sort((a, b) => a.off - b.off)[0] || null);
    };
    const pos = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const down = (e) => { el.setPointerCapture(e.pointerId); pointers.set(e.pointerId, pos(e)); start = pointers.size === 1 ? pos(e) : null; };
    const move = (e) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      const next = pos(e);
      if (pointers.size === 2) {
        const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
        zoomBy(Math.hypot(next[0] - other[0], next[1] - other[1]) / (Math.hypot(last[0] - other[0], last[1] - other[1]) || 1));
      } else {
        const v = view.current, deg = 57.3 / projection.scale();
        v.lon -= (next[0] - last[0]) * deg; v.lat = clampLat(v.lat + (next[1] - last[1]) * deg); moving();
      }
      pointers.set(e.pointerId, next);
    };
    const up = (e) => {
      const p = pos(e);
      if (e.type === "pointerup" && start && Math.hypot(p[0] - start[0], p[1] - start[1]) < 5) click(...p);
      pointers.delete(e.pointerId); start = null;
    };
    const wheel = (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); };
    const keys = (e) => {
      const v = view.current, step = 10 / v.k;
      const turn = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (turn) { e.preventDefault(); v.lon += turn[0]; v.lat = clampLat(v.lat + turn[1]); moving(); }
      if (e.key === "+" || e.key === "=") zoomBy(1.4);
      if (e.key === "-") zoomBy(0.7);
    };
    const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, wheel, keydown: keys };
    Object.entries(events).forEach(([n, f]) => el.addEventListener(n, f, { passive: false }));
    const ro = new ResizeObserver(([e]) => {
      w = e.contentRect.width; h = e.contentRect.height;
      const dpr = window.devicePixelRatio || 1;
      el.width = w * dpr; el.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); render();
    });
    ro.observe(el);

    api.current = {
      render, zoomBy,
      fit() {
        const d = data.current, v = view.current;
        if (!d.from) return render();
        v.lon = d.from.lon; v.lat = clampLat(d.from.lat); v.k = 1;
        if (d.to) { // turn the globe to the middle of the route
          const vec = (a) => { const r = Math.PI / 180; return [Math.cos(a.lat * r) * Math.cos(a.lon * r), Math.cos(a.lat * r) * Math.sin(a.lon * r), Math.sin(a.lat * r)]; };
          const [x, y, z] = vec(d.from).map((n, i) => n + vec(d.to)[i]);
          v.lon = Math.atan2(y, x) * 57.2958; v.lat = clampLat(Math.atan2(z, Math.hypot(x, y)) * 57.2958);
        } else if (d.rings.length) {
          const angle = Math.max(...d.rings.map((r) => r.rangeNm)) / 3440;
          if (angle < 1.4) v.k = Math.min(5, Math.max(1, 0.8 / Math.sin(angle)));
        }
        render();
      },
    };
    return () => { ro.disconnect(); cancelAnimationFrame(frame); clearTimeout(settle); Object.entries(events).forEach(([n, f]) => el.removeEventListener(n, f)); };
  }, []);

  useEffect(() => { api.current.fit(); }, [from, to, rings.map((r) => r.id).join()]);
  useEffect(() => { api.current.render(); }, [airports]);

  return (
    <>
      <canvas ref={canvas} tabIndex="0" aria-label="Globe showing aircraft range. Drag or use the arrow keys to turn it; plus and minus zoom." />
      <div className="rx-zoom">
        <button onClick={() => api.current.zoomBy(1.5)} aria-label="Zoom in">+</button>
        <button onClick={() => api.current.zoomBy(0.67)} aria-label="Zoom out">−</button>
        <button onClick={() => api.current.fit()}>Fit</button>
      </div>
    </>
  );
}
