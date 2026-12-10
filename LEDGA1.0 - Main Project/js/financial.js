// Integer minor units keep financial totals deterministic at NGN 2-decimal precision.
export const moneyToMinor = (value) => {
  const text = String(value ?? "0").trim();
  if (!text) return 0;
  const negative = text.startsWith("-");
  const unsigned = text.replace(/^-/, "").replace(/[^0-9.]/g, "");
  const [whole = "0", fraction = ""] = unsigned.split(".");
  const cents = (fraction + "00").slice(0, 2);
  const minor = (BigInt(whole || "0") * 100n) + BigInt(cents);
  return negative ? -minor : minor;
};

export const minorToMoney = (minor) => (Number(minor) / 100).toFixed(2);
export const addMoney = (left, right) => minorToMoney(moneyToMinor(left) + moneyToMinor(right));
export const subtractMoney = (left, right) => minorToMoney(moneyToMinor(left) - moneyToMinor(right));
export const formatMoney = (value) => `₦${Number(minorToMoney(moneyToMinor(value))).toLocaleString("en-NG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})}`;
