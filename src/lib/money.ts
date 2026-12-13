const euros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

/** Montant en euros. Exemple : 12.5 → « 12,50 € ». */
export function formatMoney(value: number): string {
  return euros.format(value);
}
