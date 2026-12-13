import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/shell/status-badge";
import { findNavItem } from "@/components/shell/sidebar";
import { ROLE_LABELS } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import type { RoleKey } from "@/features/identite/types";
import { preferManualAccount } from "@/lib/auth/gate-session-marker";
import { authEnabled, signOut } from "@/lib/auth/client";

export function Topbar({
  pathname,
  onMenu,
}: {
  pathname: string;
  onMenu: () => void;
}) {
  const current = findNavItem(pathname);
  const [role, setRole] = useState<RoleKey | null>(null);
  const [name, setName] = useState("");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyAccess()
      .then((access) => {
        if (cancelled) return;
        setRole(access.role);
        setName(access.name);
      })
      .catch(() => {
        if (cancelled) return;
        setRole(null);
        setName("");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-8">
      <span className="absolute inset-x-0 top-0 h-0.5 bg-pine" aria-hidden="true" />
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          className="grid size-11 place-items-center rounded-md text-ink md:hidden"
          aria-label="Ouvrir le menu"
          onClick={onMenu}
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
        <p className="truncate font-medium text-ink">{current.label}</p>
      </div>
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <p className="hidden text-sm text-muted lg:block" suppressHydrationWarning>
          {formatDateTime(new Date())}
        </p>
        {role ? <StatusBadge tone="ok">{ROLE_LABELS[role]}</StatusBadge> : null}
        {name ? <span className="max-w-28 truncate text-sm text-ink sm:max-w-36">{name}</span> : null}
        {authEnabled ? (
          <button
            type="button"
            disabled={leaving}
            onClick={() => {
              preferManualAccount();
              setLeaving(true);
              void signOut("/login").catch(() => setLeaving(false));
            }}
            className="min-h-11 rounded-md bg-pine px-3 text-sm text-on-pine disabled:opacity-60"
          >
            {leaving ? "Sortie…" : "Déconnexion"}
          </button>
        ) : null}
      </div>
    </header>
  );
}
