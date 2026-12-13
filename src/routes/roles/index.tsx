import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { RoleMatrix } from "@/components/identite/role-matrix";
import { createUserRefusal } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import type { RoleKey } from "@/features/identite/types";

export const Route = createFileRoute("/roles/")({
  component: RolesPage,
});

function RolesPage() {
  const [role, setRole] = useState<RoleKey | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyAccess()
      .then((access) => {
        if (!cancelled) setRole(access.role);
      })
      .catch(() => {
        if (!cancelled) setRole(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page
      title="Rôles"
      lede="Six rôles, un entrepôt. Un magasinier consulte et déplace le stock. Il ne nomme personne."
    >
      <p className="rounded-lg bg-surface px-4 py-3 text-sm text-ink shadow-card">
        {createUserRefusal("magasinier", "administrateur")}
      </p>
      <RoleMatrix current={role} />
    </Page>
  );
}
