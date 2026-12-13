import { UNIT_IDS, type UnitId } from "./types.ts";

const REFERENCE = /^[A-Z0-9][A-Z0-9 ./_-]{0,39}$/;

export function normalizeReference(value: string): string {
  return value.trim().replace(/\s+/g, " ").toUpperCase();
}

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function referenceClash(
  existing: readonly string[],
  reference: string,
  ignore?: string,
): boolean {
  const next = normalizeReference(reference);
  const skip = ignore === undefined ? null : normalizeReference(ignore);
  return existing.some((item) => {
    const current = normalizeReference(item);
    if (skip !== null && current === skip) return false;
    return current === next;
  });
}

export function referenceIssue(reference: string, existing: readonly string[], ignore?: string): string | null {
  const next = normalizeReference(reference);
  if (!next) return "Indiquez une référence.";
  if (!REFERENCE.test(next)) {
    return "La référence commence par une lettre ou un chiffre, sans autre signe que . / _ -";
  }
  if (referenceClash(existing, next, ignore)) return "Cette référence existe déjà.";
  return null;
}

export function nameClash(existing: readonly string[], name: string, ignore?: string): boolean {
  const next = normalizeName(name).toLowerCase();
  const skip = ignore === undefined ? null : normalizeName(ignore).toLowerCase();
  return existing.some((item) => {
    const current = normalizeName(item).toLowerCase();
    if (skip !== null && current === skip) return false;
    return current === next;
  });
}

export function isUnit(value: string): value is UnitId {
  return (UNIT_IDS as readonly string[]).includes(value);
}

export function thresholdIssue(value: number): string | null {
  if (!Number.isFinite(value)) return "Le seuil doit être un nombre.";
  if (value < 0) return "Le seuil ne peut pas être négatif.";
  if (value > 1_000_000_000) return "Le seuil est trop grand.";
  return null;
}

export function documentOnInactiveArticle(active: boolean): string | null {
  if (active) return null;
  return "Un article inactif n'accepte plus de nouveau document.";
}

export function articleDeleteRefusal(movements: number): string | null {
  if (movements > 0) {
    return "Cet article a déjà des mouvements. Désactivez-le au lieu de le supprimer.";
  }
  return null;
}
