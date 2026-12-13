import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { PartyForm } from "@/components/tiers/party-form";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { createSupplier } from "@/features/tiers/server";
import type { PartyDraft } from "@/features/tiers/types";

export const Route = createFileRoute("/fournisseurs/nouveau")({
  component: NewSupplierPage,
});

const empty: PartyDraft = { name: "", email: "", phone: "", city: "", active: true };

function NewSupplierPage() {
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyAccess()
      .then((access) => {
        if (!cancelled) setAllowed(can(access.role, "purchases.write"));
      })
      .catch(() => {
        if (!cancelled) setAllowed(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page
      title="Nouveau fournisseur"
      lede="Cette fiche sert aux achats. Elle n'apparaît pas dans les clients."
      actions={
        <Link to="/fournisseurs" className="inline-flex min-h-11 items-center rounded-md px-3 text-ink hover:bg-hover">
          Retour aux fournisseurs
        </Link>
      }
    >
      {allowed === false ? (
        <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
          Votre rôle ne permet pas de modifier les fournisseurs.
        </p>
      ) : null}
      {allowed ? (
        <PartyForm
          initial={empty}
          submitLabel="Créer le fournisseur"
          pendingLabel="Création…"
          onSubmit={async (draft) => {
            const result = await createSupplier({ data: draft });
            if (!result.ok) return result.message;
            await navigate({ to: "/fournisseurs/$supplierId", params: { supplierId: result.data.id } });
            return null;
          }}
        />
      ) : allowed === null ? (
        <p className="text-sm text-muted">Chargement…</p>
      ) : null}
    </Page>
  );
}
