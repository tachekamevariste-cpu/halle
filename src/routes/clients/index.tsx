import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Contact } from "lucide-react";
import { Page } from "@/components/shell/page";
import { PartyTable } from "@/components/tiers/party-table";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { listCustomers } from "@/features/tiers/server";
import type { Party } from "@/features/tiers/types";

export const Route = createFileRoute("/clients/")({
  component: CustomersPage,
});

function CustomersPage() {
  const [parties, setParties] = useState<Party[] | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), listCustomers()])
      .then(([access, result]) => {
        if (cancelled) return;
        setCanWrite(can(access.role, "sales.write"));
        if (!result.ok) {
          setParties([]);
          setMessage(result.message);
          return;
        }
        setParties(result.data);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Les clients sont illisibles.");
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
      title="Clients"
      lede="Registre des ventes. Créer un client ne crée pas un fournisseur."
      actions={
        canWrite ? (
          <Link to="/clients/nouveau" className="inline-flex min-h-11 items-center rounded-md bg-pine px-4 text-on-pine">
            Nouveau client
          </Link>
        ) : null
      }
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {parties && !canWrite ? (
        <p className="rounded-lg bg-surface px-4 py-3 text-sm text-muted shadow-card">
          Consultation seule. Le vendeur et l'administrateur modifient les clients.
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
        <PartyTable parties={visible} kind="client" canWrite={canWrite} onChange={setParties} onError={setMessage} emptyIcon={Contact} />
      ) : (
        <p className="text-sm text-muted">Chargement…</p>
      )}
    </Page>
  );
}
