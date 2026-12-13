import type { MovementKind } from "@/features/stock/rules";

export type StockOption = { id: string; label: string };

export type StockContext = {
  canMove: boolean;
  canAdjust: boolean;
  articles: StockOption[];
  locations: StockOption[];
};

export type BalanceRow = {
  id: string;
  reference: string;
  name: string;
  location: string;
  onHand: number;
  reserved: number;
  available: number;
};

export type MovementRow = {
  id: string;
  when: string;
  kind: MovementKind;
  article: string;
  location: string;
  qty: number;
  signedQty: number;
  actor: string;
  motif: string | null;
};

export type StockResult<T> = { ok: true; data: T } | { ok: false; message: string };
