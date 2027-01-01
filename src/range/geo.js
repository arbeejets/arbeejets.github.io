import { geoCircle, geoDistance } from "./vendor.js";
const NM_PER_RADIAN = 6371008.8 / 1852; // mean Earth radius in nautical miles
export const point = (a) => [a.lon, a.lat];
export const distanceNm = (a, b) => geoDistance(point(a), point(b)) * NM_PER_RADIAN;
export const ring = (airport, nm) => geoCircle().center(point(airport)).radius((nm / NM_PER_RADIAN) * (180 / Math.PI)).precision(1)();
export const COLOURS = ["#c9a35b", "#6fb7d6", "#e58b7a", "#8fd19e", "#b7a2ea", "#f2f0e9"];
export const nm = (n) => `${Math.round(n).toLocaleString("en-US")} nm`;
