export type OrderStatus = "brouillon" | "confirmee" | "partielle" | "soldee" | "annulee";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  brouillon: "Brouillon",
  confirmee: "Confirmée",
  partielle: "Partielle",
  soldee: "Soldée",
  annulee: "Annulée",
};

export function isStatus(value: string): value is OrderStatus {
  return value in STATUS_LABELS;
}

export function quantityIssue(qty: number): string | null {
  if (!Number.isFinite(qty) || qty <= 0) return "La quantité doit être supérieure à zéro.";
  return null;
}

export function confirmIssue(status: OrderStatus): string | null {
  if (status !== "brouillon") return "Seule une commande en brouillon se confirme.";
  return null;
}

export function cancelIssue(status: OrderStatus, shipped: number): string | null {
  if (status === "annulee" || status === "soldee") return "Cette commande ne s'annule plus.";
  if (shipped > 0) return "Une commande déjà livrée ne s'annule pas.";
  return null;
}

export function deliverIssue(
  status: OrderStatus,
  ordered: number,
  shipped: number,
  available: number,
  qty: number,
): string | null {
  if (status !== "confirmee" && status !== "partielle") {
    return "On ne livre qu'une commande confirmée.";
  }
  const qtyError = quantityIssue(qty);
  if (qtyError) return qtyError;
  if (shipped + qty > ordered + 0.0005) return "La livraison dépasse le reste à livrer.";
  if (qty > available + 0.0005) return "La livraison dépasse le disponible.";
  return null;
}

export function nextStatus(lines: { ordered: number; shipped: number }[]): OrderStatus {
  const open = lines.some((line) => line.shipped + 0.0005 < line.ordered);
  return open ? "partielle" : "soldee";
}
