const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const euro = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });

export const formatCount = (n: number) => compact.format(n);
export const formatMoney = (cents: number) => euro.format(cents / 100);
export const formatPercent = (ratio: number) => `${(ratio * 100).toFixed(1)}%`;
export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
