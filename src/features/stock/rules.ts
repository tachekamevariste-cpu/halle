export const MOVEMENT_KINDS = [
  "reception",
  "consommation_atelier",
  "entree_support_fini",
  "sortie_vente",
  "retour_client",
  "retour_fournisseur",
  "transfert",
  "ajustement_entrant",
  "ajustement_sortant",
] as const;

export type MovementKind = (typeof MOVEMENT_KINDS)[number];

export const KIND_LABELS: Record<MovementKind, string> = {
  reception: "Réception",
  consommation_atelier: "Consommation atelier",
  entree_support_fini: "Entrée de support fini",
  sortie_vente: "Sortie vente",
  retour_client: "Retour client",
  retour_fournisseur: "Retour fournisseur",
  transfert: "Transfert",
  ajustement_entrant: "Ajustement entrant",
  ajustement_sortant: "Ajustement sortant",
};

const OUTGOING = new Set<MovementKind>([
  "consommation_atelier",
  "sortie_vente",
  "retour_fournisseur",
  "ajustement_sortant",
]);

export function isKind(value: string): value is MovementKind {
  return (MOVEMENT_KINDS as readonly string[]).includes(value);
}

export function isOutgoing(kind: MovementKind): boolean {
  return OUTGOING.has(kind) || kind === "transfert";
}

const DOCUMENT_KINDS = new Set<MovementKind>([
  "reception",
  "sortie_vente",
  "retour_client",
  "retour_fournisseur",
]);

export function isDocumentKind(kind: MovementKind): boolean {
  return DOCUMENT_KINDS.has(kind);
}

export function freeMovementIssue(kind: MovementKind): string | null {
  if (!isDocumentKind(kind)) return null;
  if (kind === "reception") return "Une réception se saisit sur le bon de réception.";
  if (kind === "sortie_vente") return "Une livraison se saisit sur le bon de livraison.";
  return "Un retour se saisit sur le bon de retour.";
}

export function isAdjustment(kind: MovementKind): boolean {
  return kind === "ajustement_entrant" || kind === "ajustement_sortant";
}

export function signedDelta(kind: MovementKind, qty: number): number {
  const amount = Math.abs(qty);
  if (kind === "transfert") return -amount;
  return OUTGOING.has(kind) ? -amount : amount;
}

export function quantityIssue(qty: number): string | null {
  if (!Number.isFinite(qty) || qty <= 0) return "La quantité doit être supérieure à zéro.";
  return null;
}

export function insufficientStock(available: number, outgoing: number): string | null {
  if (outgoing > available + 0.0005) return "La sortie dépasse le disponible.";
  return null;
}

export function motifIssue(kind: MovementKind, motif: string): string | null {
  if (isAdjustment(kind) && motif.trim().length === 0) {
    return "Un ajustement exige un motif.";
  }
  return null;
}

export function transferIssue(fromId: string, toId: string): string | null {
  if (fromId === toId) return "Un transfert relie deux emplacements différents.";
  return null;
}

export function secondOutflowRefused(available: number, first: number, second: number): boolean {
  return insufficientStock(available, first) === null && insufficientStock(available - first, second) !== null;
}
