export const ROLE_KEYS = [
  "administrateur",
  "responsable_stock",
  "magasinier",
  "acheteur",
  "vendeur",
  "direction",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export const PERMISSIONS = [
  "users.manage",
  "users.assign_admin",
  "stock.read",
  "catalogue.write",
  "stock.move",
  "stock.adjust",
  "purchases.write",
  "sales.write",
  "reports.read",
  "settings.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export type Member = {
  userId: string;
  name: string;
  email: string;
  role: RoleKey | null;
  active: boolean;
};

export type Access = {
  userId: string;
  name: string;
  email: string;
  role: RoleKey | null;
  active: boolean;
  permissions: Permission[];
};
