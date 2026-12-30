/* Membership prices. Change them here only. */
export const PRICES = {
  ZAR: { symbol: "R", joining: 80000, renewal: 40000 },
  USD: { symbol: "$", joining: 12000, renewal: 6000 },
};
export const money = (cur, n) => PRICES[cur].symbol + n.toLocaleString("en-US");
export const joiningFee = (cur, discount = 0) => Math.round(PRICES[cur].joining * (100 - discount) / 100);
export const cleanCode = (s) => (s || "").replace(/[^A-Za-z0-9-]/g, "").toUpperCase().slice(0, 30);
