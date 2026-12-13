export type Location = {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
  active: boolean;
  articles: number;
  quantity: number;
};

export type Warehouse = {
  id: string;
  name: string;
  locations: Location[];
};

export type WarehouseResult<T> = { ok: true; data: T } | { ok: false; message: string };
