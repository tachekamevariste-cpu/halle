export type AlertRow = {
  id: string;
  article: string;
  unit: string;
  available: number;
  threshold: number;
  shortage: number;
};

export type AlertResult<T> = { ok: true; data: T } | { ok: false; message: string };
