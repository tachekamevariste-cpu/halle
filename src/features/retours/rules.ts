export type ReturnWay = "client" | "fournisseur";

export const WAY_LABELS: Record<ReturnWay, string> = {
  client: "Retour client",
  fournisseur: "Retour fournisseur",
};

export function isWay(value: string): value is ReturnWay {
  return value === "client" || value === "fournisseur";
}

export function returnable(moved: number, already: number): number {
  return Math.max(0, moved - already);
}

export function returnIssue(
  way: ReturnWay,
  returnableQty: number,
  available: number,
  qty: number,
): string | null {
  if (!Number.isFinite(qty) || qty <= 0) return "La quantité doit être supérieure à zéro.";
  if (qty > returnableQty + 0.0005) {
    return way === "client"
      ? "Le retour dépasse la quantité encore retournable de la livraison."
      : "Le retour dépasse la quantité encore retournable de la réception.";
  }
  if (way === "fournisseur" && qty > available + 0.0005) {
    return "Le retour fournisseur dépasse le disponible.";
  }
  return null;
}
