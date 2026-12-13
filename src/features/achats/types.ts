import type { OrderStatus } from "@/features/achats/rules";

export type Choice = { id: string; label: string };

export type PurchaseLine = {
  id: string;
  articleId: string;
  article: string;
  ordered: number;
  received: number;
};

export type PurchaseOrder = {
  id: string;
  number: string;
  supplier: string;
  status: OrderStatus;
  createdAt: string;
  lines: PurchaseLine[];
};

export type ReceiptRow = {
  id: string;
  when: string;
  number: string;
  article: string;
  location: string;
  qty: number;
};

export type PurchaseContext = {
  canBuy: boolean;
  canReceive: boolean;
  suppliers: Choice[];
  articles: Choice[];
  locations: Choice[];
  orders: PurchaseOrder[];
  receipts: ReceiptRow[];
};

export type PurchaseResult<T> = { ok: true; data: T } | { ok: false; message: string };
