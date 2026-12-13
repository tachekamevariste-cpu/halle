import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { PartyForm } from "@/components/tiers/party-form";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { createCustomer } from "@/features/tiers/server";
import type { PartyDraft } from "@/features/tiers/types";

export const Route = createFileRoute("/clients/nouveau")({
  component: NewCustomerPage,
});

const empty: PartyDraft = { name: "", email: "", phone: "", city: "", active: true };

function NewCustomerPage() {
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyAccess()
      .then((access) => {
        if (!cancelled) setAllowed(can(access.role, "sales.write"));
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
      title="Nouveau client"
      lede="Cette fiche sert aux ventes. Elle n'apparaît pas chez les fournisseurs."
      actions={
        <Link to="/clients" className="inline-flex min-h-11 items-center rounded-md px-3 text-ink hover:bg-hover">
          Retour aux clients
        </Link>
      }
    >
      {allowed === false ? (
        <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
          Votre rôle ne permet pas de modifier les clients.
        </p>
      ) : null}
      {allowed ? (
        <PartyForm
          initial={empty}
          submitLabel="Créer le client"
          pendingLabel="Création…"
          onSubmit={async (draft) => {
            const result = await createCustomer({ data: draft });
            if (!result.ok) return result.message;
            await navigate({ to: "/clients/$customerId", params: { customerId: result.data.id } });
            return null;
          }}
        />
      ) : allowed === null ? (
        <p className="text-sm text-muted">Chargement…</p>
      ) : null}
    </Page>
  );
}
