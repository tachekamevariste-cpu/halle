import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { DataTable } from "@/components/shell/data-table";
import { StatusBadge } from "@/components/shell/status-badge";
import { deleteCustomer, deleteSupplier } from "@/features/tiers/server";
import type { Party, PartyKind } from "@/features/tiers/types";

export function PartyTable({
  parties,
  kind,
  canWrite,
  onChange,
  onError,
  emptyIcon,
}: {
  parties: Party[];
  kind: PartyKind;
  canWrite: boolean;
  onChange: (parties: Party[]) => void;
  onError: (message: string) => void;
  emptyIcon: LucideIcon;
}) {
  const noun = kind === "fournisseur" ? "fournisseur" : "client";

  async function remove(party: Party) {
    if (!window.confirm(`Supprimer ${party.name} ? Cette action est définitive.`)) return;
    const result =
      kind === "fournisseur"
        ? await deleteSupplier({ data: { id: party.id } })
        : await deleteCustomer({ data: { id: party.id } });
    if (!result.ok) {
      onError(result.message);
      return;
    }
    onChange(result.data);
  }

  return (
    <DataTable
      caption={kind === "fournisseur" ? "Fournisseurs" : "Clients"}
      columns={[
        {
          id: "name",
          header: "Nom",
          cell: (row) =>
            kind === "fournisseur" ? (
              <Link to="/fournisseurs/$supplierId" params={{ supplierId: row.id }} className="font-medium text-pine">
                {row.name}
              </Link>
            ) : (
              <Link to="/clients/$customerId" params={{ customerId: row.id }} className="font-medium text-pine">
                {row.name}
              </Link>
            ),
        },
        { id: "city", header: "Ville", cell: (row) => row.city || "—" },
        { id: "email", header: "E-mail", cell: (row) => row.email || "—" },
        { id: "phone", header: "Téléphone", cell: (row) => row.phone || "—" },
        {
          id: "state",
          header: "État",
          cell: (row) => (
            <StatusBadge tone={row.active ? "ok" : "draft"}>{row.active ? "Actif" : "Inactif"}</StatusBadge>
          ),
        },
        {
          id: "actions",
          header: "Actions",
          cell: (row) => (
            <span className="flex flex-wrap gap-1">
              {kind === "fournisseur" ? (
                <Link
                  to="/fournisseurs/$supplierId"
                  params={{ supplierId: row.id }}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-ink hover:bg-hover"
                >
                  {canWrite ? "Modifier" : "Voir"}
                </Link>
              ) : (
                <Link
                  to="/clients/$customerId"
                  params={{ customerId: row.id }}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-ink hover:bg-hover"
                >
                  {canWrite ? "Modifier" : "Voir"}
                </Link>
              )}
              {canWrite ? (
                <button
                  type="button"
                  onClick={() => void remove(row)}
                  className="min-h-11 rounded-md px-3 text-sm text-oxide hover:bg-hover"
                >
                  Supprimer
                </button>
              ) : null}
            </span>
          ),
        },
      ]}
      rows={parties}
      rowKey={(row) => row.id}
      emptyIcon={emptyIcon}
      emptyTitle={kind === "fournisseur" ? "Aucun fournisseur" : "Aucun client"}
      emptyDescription={`Aucune fiche ${noun}. Un fournisseur n'est pas un client : ce sont deux registres.`}
    />
  );
}
