import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useRouterState } from "@tanstack/react-router";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { canOpen } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import type { RoleKey } from "@/features/identite/types";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, isPending } = useCurrentUserState();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<RoleKey | null>(null);
  const [roleReady, setRoleReady] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMyAccess()
      .then((access) => {
        if (!cancelled) setRole(access.role);
      })
      .catch(() => {
        if (!cancelled) setRole(null);
      })
      .finally(() => {
        if (!cancelled) setRoleReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (pathname === "/login") {
    if (isPending) return <div className="min-h-screen bg-bg" />;
    if (user) return <Navigate to="/" />;
    return <div className="min-h-screen bg-bg text-ink">{children}</div>;
  }

  if (isPending) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-6 text-center text-ink">
        <div>
          <img src="/logo.svg" alt="" className="mx-auto size-16" />
          <p className="mt-3 font-display text-3xl">Halle</p>
          <p className="mt-2 text-sm text-muted">Ouverture de la session</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" search={{ mode: undefined }} />;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <a
        href="#contenu"
        className="absolute top-3 left-3 z-50 -translate-y-24 rounded-md bg-pine px-3 py-2 text-on-pine focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <Sidebar pathname={pathname} role={role} open={open} onClose={() => setOpen(false)} />
      <div className="min-w-0 md:pl-64">
        <Topbar pathname={pathname} onMenu={() => setOpen(true)} />
        <main id="contenu" className="min-w-0 px-4 py-6 md:px-8 md:py-8">
          {!roleReady ? null : canOpen(role, pathname) ? (
            children
          ) : (
            <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
              Cette page ne fait pas partie de votre rôle.
            </p>
          )}
        </main>
      </div>
    </div>
  );
}
