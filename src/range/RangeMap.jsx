import { useEffect, useMemo, useRef, useState } from "react";
import { feature, geoGraticule10, geoNaturalEarth1, geoPath, select, zoom, zoomIdentity } from "./vendor.js";
import world from "./world.json";
import { point, ring, nm } from "./geo.js";
import { codes } from "./airports.js";

const land = feature(world, world.objects.countries);

export default function RangeMap({ airports, from, to, rings, onFrom, onTo }) {
  const svg = useRef(null);
  const behaviour = useRef(null);
  const [size, setSize] = useState({ w: 800, h: 560 });
  const [t, setT] = useState(zoomIdentity);
  const [info, setInfo] = useState(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(svg.current);
    return () => ro.disconnect();
  }, []);

  // The map is centred on the departure airport, so rings are never split at the date line
  const { path, project } = useMemo(() => {
    const projection = geoNaturalEarth1().rotate([from ? -from.lon : -20, 0]).fitExtent([[8, 8], [size.w - 8, size.h - 8]], { type: "Sphere" });
    return { path: geoPath(projection), project: projection };
  }, [from, size]);

  useEffect(() => {
    behaviour.current = zoom().scaleExtent([1, 60]).extent([[0, 0], [size.w, size.h]]).translateExtent([[0, 0], [size.w, size.h]])
      .on("zoom", (e) => setT(e.transform));
    select(svg.current).call(behaviour.current);
  }, [size]);

  const apply = (transform) => select(svg.current).call(behaviour.current.transform, transform);
  const fit = () => {
    if (!from) return apply(zoomIdentity);
    const radius = Math.max(0, ...rings.map((r) => r.rangeNm));
    const [[x0, y0], [x1, y1]] = path.bounds(ring(from, radius || 600));
    const k = Math.max(1, Math.min(60, 0.9 * Math.min(size.w / (x1 - x0), size.h / (y1 - y0))));
    apply(zoomIdentity.translate(size.w / 2, size.h / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
  };
  const key = rings.map((r) => r.id).join();
  useEffect(() => { fit(); }, [from, key, size]);

  const marker = (a, cls, r) => {
    const [x, y] = project(point(a));
    return <circle key={cls + a.id} className={cls} cx={x} cy={y} r={r / t.k} onClick={() => setInfo({ airport: a })}><title>{a.name}</title></circle>;
  };
  // More airports appear as you zoom in; only those on screen are drawn
  const nearby = t.k < 2.5 ? [] : airports.filter((a) => {
    if (a.rank > (t.k > 10 ? 1 : 0)) return false;
    const [x, y] = t.apply(project(point(a)));
    return x > 0 && y > 0 && x < size.w && y < size.h;
  }).slice(0, 250);

  return (
    <div className="rx-map">
      <svg ref={svg} role="img" aria-label="World map showing aircraft range rings">
        <g transform={t.toString()}>
          <path className="rx-sea" d={path({ type: "Sphere" })} />
          <path className="rx-grid" d={path(geoGraticule10())} />
          <path className="rx-land" d={path(land)} />
          {from && rings.map((r) => (
            <path key={r.id} className="rx-ring" d={path(ring(from, r.rangeNm))} style={{ stroke: r.colour, fill: r.colour }}
              onClick={() => setInfo({ ring: r })}><title>{`${r.name}: ${nm(r.rangeNm)}`}</title></path>
          ))}
          {from && to && <path className="rx-route" d={path({ type: "LineString", coordinates: [point(from), point(to)] })} />}
          {nearby.map((a) => marker(a, "rx-dot", 3))}
          {from && marker(from, "rx-from", 7)}
          {to && marker(to, "rx-to", 7)}
        </g>
      </svg>
      <div className="rx-zoom">
        <button onClick={() => select(svg.current).call(behaviour.current.scaleBy, 1.6)} aria-label="Zoom in">+</button>
        <button onClick={() => select(svg.current).call(behaviour.current.scaleBy, 0.625)} aria-label="Zoom out">−</button>
        <button onClick={fit}>Fit</button>
      </div>
      {info && (
        <div className="rx-info">
          <button className="rx-x" onClick={() => setInfo(null)} aria-label="Close">×</button>
          {info.ring ? <p><b>{info.ring.maker} {info.ring.name}</b><br />Range boundary: {nm(info.ring.rangeNm)}</p> : (
            <>
              <p><b>{info.airport.name}</b><br />{[info.airport.city, info.airport.country].filter(Boolean).join(", ")}<br />{codes(info.airport)}</p>
              <button onClick={() => { onFrom(info.airport); setInfo(null); }}>Depart from here</button>
              <button onClick={() => { onTo(info.airport); setInfo(null); }}>Fly to here</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
