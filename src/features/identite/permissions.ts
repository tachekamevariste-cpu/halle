import type { Permission, RoleKey } from "@/features/identite/types";

export const ROLE_LABELS: Record<RoleKey, string> = {
  administrateur: "Administrateur",
  responsable_stock: "Responsable stock",
  magasinier: "Magasinier",
  acheteur: "Acheteur",
  vendeur: "Vendeur",
  direction: "Direction",
};

export const PERMISSION_LABELS: Record<Permission, string> = {
  "users.manage": "Créer et modifier les comptes",
  "users.assign_admin": "Nommer un administrateur",
  "stock.read": "Consulter le stock",
  "catalogue.write": "Tenir le référentiel",
  "stock.move": "Réceptionner, livrer, transférer",
  "stock.adjust": "Ajuster un inventaire",
  "purchases.write": "Passer les achats",
  "sales.write": "Enregistrer les ventes",
  "reports.read": "Lire les rapports",
  "settings.manage": "Modifier les réglages",
};

const MATRIX: Record<RoleKey, readonly Permission[]> = {
  administrateur: [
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
  ],
  responsable_stock: ["stock.read", "catalogue.write", "stock.move", "stock.adjust", "reports.read"],
  magasinier: ["stock.read", "stock.move"],
  acheteur: ["stock.read", "purchases.write"],
  vendeur: ["stock.read", "sales.write"],
  direction: ["stock.read", "reports.read"],
};

export function permissionsFor(role: RoleKey | null): Permission[] {
  if (!role) return [];
  return [...MATRIX[role]];
}

export function can(role: RoleKey | null, permission: Permission): boolean {
  return role !== null && MATRIX[role].includes(permission);
}

const ROUTE_RULES: { prefix: string; anyOf: Permission[] }[] = [
  { prefix: "/produits", anyOf: ["stock.read"] },
  { prefix: "/categories", anyOf: ["catalogue.write"] },
  { prefix: "/entrepots", anyOf: ["catalogue.write", "stock.move", "stock.adjust"] },
  { prefix: "/stocks", anyOf: ["stock.read"] },
  { prefix: "/mouvements", anyOf: ["stock.move", "stock.adjust", "reports.read"] },
  { prefix: "/fournisseurs", anyOf: ["purchases.write"] },
  { prefix: "/achats", anyOf: ["purchases.write"] },
  { prefix: "/receptions", anyOf: ["stock.move"] },
  { prefix: "/clients", anyOf: ["sales.write"] },
  { prefix: "/ventes", anyOf: ["sales.write"] },
  { prefix: "/livraisons", anyOf: ["stock.move", "sales.write"] },
  { prefix: "/retours", anyOf: ["stock.move", "sales.write", "purchases.write"] },
  { prefix: "/inventaires", anyOf: ["stock.move", "stock.adjust"] },
  { prefix: "/alertes", anyOf: ["stock.read"] },
  { prefix: "/rapports", anyOf: ["reports.read"] },
  { prefix: "/utilisateurs", anyOf: ["users.manage"] },
  { prefix: "/roles", anyOf: ["users.manage"] },
  { prefix: "/audit", anyOf: ["users.manage"] },
  { prefix: "/parametres", anyOf: ["settings.manage"] },
];

export function canOpen(role: RoleKey | null, pathname: string): boolean {
  if (pathname === "/" || pathname === "/login") return true;
  const rule = ROUTE_RULES.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`),
  );
  if (!rule) return false;
  return rule.anyOf.some((permission) => can(role, permission));
}

export type CreateUserDecision =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "cannot_assign_admin" };

export function decideCreateUser(
  actor: RoleKey | null,
  target: RoleKey,
): CreateUserDecision {
  if (!can(actor, "users.manage")) return { ok: false, reason: "forbidden" };
  if (target === "administrateur" && !can(actor, "users.assign_admin")) {
    return { ok: false, reason: "cannot_assign_admin" };
  }
  return { ok: true };
}

export function createUserRefusal(
  actor: RoleKey | null,
  target: RoleKey,
): string | null {
  const decision = decideCreateUser(actor, target);
  if (decision.ok) return null;
  if (target === "administrateur") {
    if (actor === "magasinier") return "Un magasinier ne peut pas créer un administrateur.";
    return "Seul un administrateur peut créer un administrateur.";
  }
  return "Votre rôle ne permet pas de créer un compte.";
}
