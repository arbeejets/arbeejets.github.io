let cache;
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const regions = new Intl.DisplayNames(["en"], { type: "region" });
export function loadAirports() {
  cache ??= import("./airports.json").then(({ default: rows }) =>
    rows.map(([icao, iata, name, city, iso, lat, lon, rank]) => {
      const country = regions.of(iso) || iso;
      return { icao, iata, name, city, country, lat, lon, rank, id: `${icao}-${iata}-${lat}`, text: fold(`${name} ${city} ${country}`) };
    }));
  return cache;
}
export function search(list, q) {
  const s = fold(q.trim());
  if (s.length < 2) return [];
  const code = s.toUpperCase();
  const score = (a) => a.iata === code || a.icao === code ? 0 : fold(a.city).startsWith(s) ? 1 : s.split(/\s+/).every((w) => a.text.includes(w)) ? 2 : 9;
  return list.map((a) => [score(a), a]).filter(([n]) => n < 9).sort((x, y) => x[0] - y[0] || x[1].rank - y[1].rank).slice(0, 8).map(([, a]) => a);
}
export const codes = (a) => [a.icao, a.iata].filter(Boolean).join(" / ");
