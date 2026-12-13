import { canOpen } from "@/features/identite/permissions";
import type { RoleKey } from "@/features/identite/types";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Boxes,
  ChevronRight,
  ClipboardCheck,
  Contact,
  Factory,
  LayoutDashboard,
  Package,
  PackageOpen,
  Receipt,
  ScrollText,
  Settings,
  Shield,
  ShoppingBag,
  Tags,
  Truck,
  Undo2,
  Users,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

const HOME: NavItem = { to: "/", label: "Tableau de bord", icon: LayoutDashboard };

export const NAV: NavGroup[] = [
  {
    label: "Catalogue",
    items: [
      { to: "/produits", label: "Articles", icon: Package },
      { to: "/categories", label: "Catégories", icon: Tags },
    ],
  },
  {
    label: "Stock",
    items: [
      { to: "/entrepots", label: "Entrepôt", icon: Warehouse },
      { to: "/stocks", label: "Disponible", icon: Boxes },
      { to: "/mouvements", label: "Mouvements", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Achats",
    items: [
      { to: "/fournisseurs", label: "Fournisseurs", icon: Factory },
      { to: "/achats", label: "Commandes", icon: ShoppingBag },
      { to: "/receptions", label: "Réceptions", icon: PackageOpen },
    ],
  },
  {
    label: "Ventes",
    items: [
      { to: "/clients", label: "Clients", icon: Contact },
      { to: "/ventes", label: "Commandes", icon: Receipt },
      { to: "/livraisons", label: "Livraisons", icon: Truck },
      { to: "/retours", label: "Retours", icon: Undo2 },
    ],
  },
  {
    label: "Contrôle",
    items: [
      { to: "/inventaires", label: "Inventaires", icon: ClipboardCheck },
      { to: "/alertes", label: "Alertes", icon: Bell },
      { to: "/rapports", label: "Rapports", icon: BarChart3 },
    ],
  },
  {
    label: "Accès",
    items: [
      { to: "/utilisateurs", label: "Utilisateurs", icon: Users },
      { to: "/roles", label: "Rôles", icon: Shield },
      { to: "/audit", label: "Journal", icon: ScrollText },
      { to: "/parametres", label: "Réglages", icon: Settings },
    ],
  },
];

function groupFor(pathname: string): string | null {
  return (
    NAV.find((group) =>
      group.items.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`)),
    )?.label ?? null
  );
}

export function findNavItem(pathname: string): NavItem {
  const flat = [HOME, ...NAV.flatMap((group) => group.items)];
  return (
    flat.find((item) =>
      item.to === "/"
        ? pathname === "/"
        : pathname === item.to || pathname.startsWith(`${item.to}/`),
    ) ?? flat[0]!
  );
}

export function Sidebar({
  pathname,
  open,
  role,
  onClose,
}: {
  pathname: string;
  open: boolean;
  role: RoleKey | null;
  onClose: () => void;
}) {
  const [openGroup, setOpenGroup] = useState<string | null>(() => groupFor(pathname));

  useEffect(() => {
    setOpenGroup(groupFor(pathname));
  }, [pathname]);

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Fermer le menu"
          className="fixed inset-0 z-30 bg-ink/40 md:hidden"
          onClick={onClose}
        />
      ) : null}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line bg-rail md:w-64 ${open ? "flex" : "hidden md:flex"}`}
      >
        <div className="border-b border-line px-4 py-4">
          <div className="flex items-start justify-between gap-2">
            <Link to="/" className="flex min-w-0 flex-1 flex-col items-center rounded-md">
              <img src="/logo.svg" alt="" className="size-12" />
              <span className="mt-2 font-display text-xl leading-none text-ink">Halle</span>
              <span className="mt-1 text-sm text-muted">Atelier d'impression</span>
            </Link>
            <button
              type="button"
              className="grid size-11 shrink-0 place-items-center rounded-md text-ink hover:bg-hover md:hidden"
              aria-label="Fermer"
              onClick={onClose}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Modules">
          <ul>
            <li>
              <ItemLink item={HOME} pathname={pathname} />
            </li>
          </ul>
          {NAV.filter((group) => group.items.some((item) => canOpen(role, item.to))).map((group) => {
            const visible = group.items.filter((item) => canOpen(role, item.to));
            const opened = openGroup === group.label;
            return (
              <div key={group.label} className="mt-2">
                <button
                  type="button"
                  aria-expanded={opened}
                  className="flex min-h-11 w-full items-center justify-between rounded-md px-3 text-left text-xs font-semibold tracking-wide text-sky uppercase hover:bg-hover"
                  onClick={() => setOpenGroup(opened ? null : group.label)}
                >
                  {group.label}
                  <ChevronRight
                    className={`size-4 shrink-0 transition-transform ${opened ? "rotate-90" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {opened ? (
                  <ul>
                    {visible.map((item) => (
                      <li key={item.to}>
                        <ItemLink item={item} pathname={pathname} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

function ItemLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active =
    item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm ${active ? "bg-surface font-semibold text-pine shadow-card" : "text-ink hover:bg-hover"}`}
    >
      {active ? <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-sm bg-pine" aria-hidden="true" /> : null}
      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {item.label}
    </Link>
  );
}
