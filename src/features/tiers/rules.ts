import type { PartyKind } from "./types.ts";

export function normalizePartyName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function partyNameIssue(name: string, existing: readonly string[], ignore?: string): string | null {
  const next = normalizePartyName(name);
  if (!next) return "Indiquez un nom.";
  if (next.length > 120) return "120 caractères maximum.";
  const skip = ignore === undefined ? null : normalizePartyName(ignore).toLowerCase();
  const taken = existing.some((item) => {
    const current = normalizePartyName(item).toLowerCase();
    if (skip !== null && current === skip) return false;
    return current === next.toLowerCase();
  });
  if (taken) return "Ce nom est déjà utilisé.";
  return null;
}

export function phoneIssue(phone: string): string | null {
  const next = phone.trim();
  if (!next) return null;
  if (next.length > 40) return "40 caractères maximum.";
  if (!/^[0-9+()./\s-]{4,40}$/.test(next)) return "Le téléphone n'est pas lisible.";
  return null;
}

export function partiesStayDistinct(left: PartyKind, right: PartyKind): boolean {
  return left !== right;
}

export function deletePartyRefusal(documents: number, kind: PartyKind): string | null {
  if (documents <= 0) return null;
  if (kind === "fournisseur") {
    return "Ce fournisseur a déjà des commandes. Désactivez-le au lieu de le supprimer.";
  }
  return "Ce client a déjà des commandes. Désactivez-le au lieu de le supprimer.";
}
