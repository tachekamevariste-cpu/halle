export const UNIT_IDS = ["piece", "feuille", "rame", "m2", "metre", "rouleau", "kg", "g", "litre", "ml", "carton"] as const;

export type UnitId = (typeof UNIT_IDS)[number];

export const UNIT_LABELS: Record<UnitId, string> = {
  piece: "Pièce",
  feuille: "Feuille",
  rame: "Rame",
  m2: "Mètre carré",
  metre: "Mètre",
  rouleau: "Rouleau",
  kg: "Kilogramme",
  g: "Gramme",
  litre: "Litre",
  ml: "Millilitre",
  carton: "Carton",
};

export type Category = {
  id: string;
  name: string;
  articles: number;
};

export type Article = {
  id: string;
  reference: string;
  name: string;
  unit: UnitId;
  threshold: number;
  active: boolean;
  categoryId: string | null;
  categoryName: string | null;
};

export type ArticleDraft = {
  reference: string;
  name: string;
  unit: UnitId;
  threshold: number;
  active: boolean;
  categoryId: string | null;
};

export type CatalogResult<T> = { ok: true; data: T } | { ok: false; message: string };
