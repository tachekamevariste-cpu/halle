const CODE = /^[A-Z0-9][A-Z0-9 ./_-]{0,39}$/;

export function normalizeCode(value: string): string {
  return value.trim().replace(/\s+/g, " ").toUpperCase();
}

export function normalizePlaceName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function secondWarehouseRefusal(existing: number): string | null {
  if (existing >= 1) return "Il n'existe qu'un entrepôt. Il ne se crée pas et ne se supprime pas.";
  return null;
}

export function locationCodeIssue(code: string, existing: readonly string[], ignore?: string): string | null {
  const next = normalizeCode(code);
  if (!next) return "Indiquez un code.";
  if (!CODE.test(next)) {
    return "Le code commence par une lettre ou un chiffre, sans autre signe que . / _ -";
  }
  const skip = ignore === undefined ? null : normalizeCode(ignore);
  const taken = existing.some((item) => {
    const current = normalizeCode(item);
    if (skip !== null && current === skip) return false;
    return current === next;
  });
  if (taken) return "Cet emplacement existe déjà.";
  return null;
}

export function deleteLocationRefusal(input: { isDefault: boolean; movements: number }): string | null {
  if (input.isDefault) return "L'emplacement Principal ne se supprime pas.";
  if (input.movements > 0) {
    return "Cet emplacement a déjà des mouvements. Désactivez-le au lieu de le supprimer.";
  }
  return null;
}

export function deactivateDefaultRefusal(isDefault: boolean, active: boolean): string | null {
  if (isDefault && !active) return "L'emplacement Principal reste actif.";
  return null;
}
