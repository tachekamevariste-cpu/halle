import type { InventoryStatus } from "@/features/inventaires/rules";

export type Choice = { id: string; label: string };

export type InventoryLine = {
  id: string;
  articleId: string;
  article: string;
  theoretical: number;
  counted: number | null;
};

export type Inventory = {
  id: string;
  number: string;
  location: string;
  locationId: string;
  status: InventoryStatus;
  motif: string;
  createdAt: string;
  lines: InventoryLine[];
};

export type InventoryContext = {
  canCount: boolean;
  canValidate: boolean;
  locations: Choice[];
  articles: Choice[];
  inventories: Inventory[];
};

export type InventoryResult<T> = { ok: true; data: T } | { ok: false; message: string };
