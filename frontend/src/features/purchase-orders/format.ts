/** Formats an exact decimal string, such as "1200.5", without rounding it. */
export function formatAmount(value: string, currency?: string): string {
  const [whole, fraction = ""] = value.split(".");
  const amount = `${BigInt(whole).toLocaleString()}.${fraction.padEnd(2, "0")}`;
  return currency ? `${currency} ${amount}` : amount;
}

/** Drops the trailing zeros PostgreSQL adds: "100.000" becomes "100". */
export function formatQuantity(value: string): string {
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function formatOrderDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
