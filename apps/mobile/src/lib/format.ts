const countFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
});

/** Formats an amount with thousands separators and at most one decimal: "1,163", "14.5". */
export function formatAmount(value: number) {
  return countFormat.format(value);
}
