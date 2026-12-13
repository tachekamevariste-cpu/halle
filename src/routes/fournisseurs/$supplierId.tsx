import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { StatusBadge } from "@/components/shell/status-badge";
import { PartyForm } from "@/components/tiers/party-form";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { deleteSupplier, getSupplier, updateSupplier } from "@/features/tiers/server";
import type { Party } from "@/features/tiers/types";

export const Route = createFileRoute("/fournisseurs/$supplierId")({
  component: SupplierPage,
});

function SupplierPage() {
  const { supplierId } = Route.useParams();
  const navigate = useNavigate();
  const [party, setParty] = useState<Party | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), getSupplier({ data: supplierId })])
      .then(([access, result]) => {
        if (cancelled) return;
        setCanWrite(can(access.role, "purchases.write"));
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setParty(result.data);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Le fournisseur est illisible.");
      });
    return () => {
      cancelled = true;
    };
  }, [supplierId]);

  return (
    <Page
      eyebrow="Fournisseur"
      title={party?.name ?? "Fournisseur"}
      lede="Fiche d'achat. Elle ne sert pas de client."
      actions={
        <div className="flex items-center gap-3">
          {party ? <StatusBadge tone={party.active ? "ok" : "draft"}>{party.active ? "Actif" : "Inactif"}</StatusBadge> : null}
          <Link to="/fournisseurs" className="inline-flex min-h-11 items-center rounded-md px-3 text-ink hover:bg-hover">
            Retour aux fournisseurs
          </Link>
        </div>
      }
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {saved ? <p className="text-sm text-pine">Fournisseur enregistré.</p> : null}
      {party && canWrite ? (
        <PartyForm
          key={party.id + party.name}
          initial={{ name: party.name, email: party.email, phone: party.phone, city: party.city, active: party.active }}
          submitLabel="Enregistrer"
          pendingLabel="Enregistrement…"
          onSubmit={async (draft) => {
            setSaved(false);
            const result = await updateSupplier({ data: { ...draft, id: party.id } });
            if (!result.ok) return result.message;
            setParty(result.data);
            setSaved(true);
            return null;
          }}
        />
      ) : null}
      {party && canWrite ? (
        <button
          type="button"
          onClick={() => {
            if (!window.confirm(`Supprimer ${party.name} ? Cette action est définitive.`)) return;
            void deleteSupplier({ data: { id: party.id } }).then(async (result) => {
              if (!result.ok) {
                setMessage(result.message);
                return;
              }
              await navigate({ to: "/fournisseurs" });
            });
          }}
          className="min-h-11 self-start rounded-md px-3 text-sm text-oxide hover:bg-hover"
        >
          Supprimer ce fournisseur
        </button>
      ) : null}
      {party && !canWrite ? (
        <p className="rounded-lg bg-surface px-4 py-3 text-sm text-ink shadow-card">
          Consultation seule. {party.city || "Ville non indiquée"}. {party.email || "Pas d'e-mail"}. {party.phone || "Pas de téléphone"}.
        </p>
      ) : null}
    </Page>
  );
}
