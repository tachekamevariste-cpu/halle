export type KindTotal = {
  kind: string;
  lines: number;
  qty: number;
};

export type StockLine = {
  id: string;
  article: string;
  unit: string;
  available: number;
};

export type RecentMove = {
  id: string;
  when: string;
  kind: string;
  article: string;
  qty: number;
};

export type Report = {
  receiptsToday: number;
  deliveriesToday: number;
  kinds: KindTotal[];
  stock: StockLine[];
  recent: RecentMove[];
};

export type ReportResult<T> = { ok: true; data: T } | { ok: false; message: string };
