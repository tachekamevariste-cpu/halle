import type { OrderStatus } from "@/features/ventes/rules";

export type Choice = { id: string; label: string };

export type SaleLine = {
  id: string;
  articleId: string;
  article: string;
  ordered: number;
  shipped: number;
};

export type SaleOrder = {
  id: string;
  number: string;
  customer: string;
  status: OrderStatus;
  createdAt: string;
  lines: SaleLine[];
};

export type DeliveryRow = {
  id: string;
  when: string;
  number: string;
  article: string;
  location: string;
  qty: number;
};

export type SaleContext = {
  canSell: boolean;
  canDeliver: boolean;
  customers: Choice[];
  articles: Choice[];
  locations: Choice[];
  orders: SaleOrder[];
  deliveries: DeliveryRow[];
};

export type SaleResult<T> = { ok: true; data: T } | { ok: false; message: string };
