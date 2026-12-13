import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Factory } from "lucide-react";
import { Page } from "@/components/shell/page";
import { PartyTable } from "@/components/tiers/party-table";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { listSuppliers } from "@/features/tiers/server";
import type { Party } from "@/features/tiers/types";

export const Route = createFileRoute("/fournisseurs/")({
  component: SuppliersPage,
});

function SuppliersPage() {
  const [parties, setParties] = useState<Party[] | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), listSuppliers()])
      .then(([access, result]) => {
        if (cancelled) return;
        setCanWrite(can(access.role, "purchases.write"));
        if (!result.ok) {
          setParties([]);
          setMessage(result.message);
          return;
        }
        setParties(result.data);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Les fournisseurs sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const needle = query.trim().toLowerCase();
  const visible = (parties ?? []).filter((party) => {
    if (!needle) return true;
    return [party.name, party.city, party.email, party.phone].some((value) => value.toLowerCase().includes(needle));
  });

  return (
    <Page
      title="Fournisseurs"
      lede="Registre des achats. Une fiche fournisseur n'est pas une fiche client, même si le nom est le même."
      actions={
        canWrite ? (
          <Link to="/fournisseurs/nouveau" className="inline-flex min-h-11 items-center rounded-md bg-pine px-4 text-on-pine">
            Nouveau fournisseur
          </Link>
        ) : null
      }
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {parties && !canWrite ? (
        <p className="rounded-lg bg-surface px-4 py-3 text-sm text-muted shadow-card">
          Consultation seule. L'acheteur et l'administrateur modifient les fournisseurs.
        </p>
      ) : null}
      <label className="block max-w-sm text-sm text-ink">
        Filtrer
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="mt-1 min-h-11 w-full rounded-md border border-line bg-surface px-3 text-ink"
        />
      </label>
      {parties ? (
        <PartyTable parties={visible} kind="fournisseur" canWrite={canWrite} onChange={setParties} onError={setMessage} emptyIcon={Factory} />
      ) : (
        <p className="text-sm text-muted">Chargement…</p>
      )}
    </Page>
  );
}
