import type { ReturnWay } from "@/features/retours/rules";

export type Choice = { id: string; label: string };

export type ReturnOrigin = {
  id: string;
  way: ReturnWay;
  label: string;
  articleId: string;
  locationId: string;
  returnable: number;
};

export type ReturnRow = {
  id: string;
  number: string;
  when: string;
  way: ReturnWay;
  origin: string;
  article: string;
  location: string;
  qty: number;
};

export type ReturnContext = {
  canReturnClient: boolean;
  canReturnSupplier: boolean;
  locations: Choice[];
  origins: ReturnOrigin[];
  returns: ReturnRow[];
};

export type ReturnResult<T> = { ok: true; data: T } | { ok: false; message: string };
