const quantity = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });
const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
const stamp = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatQty(value: number, unit?: string): string {
  const rendered = quantity.format(value);
  return unit ? `${rendered} ${unit}` : rendered;
}

export function formatDate(value: Date): string {
  return day.format(value);
}

export function formatDateTime(value: Date): string {
  return stamp.format(value);
}
