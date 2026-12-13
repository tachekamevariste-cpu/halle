export type InventoryStatus = "brouillon" | "valide";

export function countIssue(counted: number): string | null {
  if (!Number.isFinite(counted) || counted < 0) return "Le compté ne peut pas être négatif.";
  return null;
}

export function motifIssue(motif: string): string | null {
  if (motif.trim().length === 0) return "Un inventaire validé exige un motif.";
  return null;
}

export function gap(theoretical: number, counted: number): number {
  return counted - theoretical;
}

export function adjustmentOf(delta: number): "aucun" | "ajustement_entrant" | "ajustement_sortant" {
  if (Math.abs(delta) < 0.0005) return "aucun";
  return delta > 0 ? "ajustement_entrant" : "ajustement_sortant";
}

export function staleIssue(snapshot: number, current: number): string | null {
  if (Math.abs(snapshot - current) > 0.0005) {
    return "Le stock a bougé depuis le début du comptage. Rouvrez l'inventaire.";
  }
  return null;
}
