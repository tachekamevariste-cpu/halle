import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { Page } from "@/components/shell/page";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import { getAlerts } from "@/features/alertes/server";
import type { AlertRow } from "@/features/alertes/types";
import { formatQty } from "@/lib/format";

export const Route = createFileRoute("/alertes/")({
  component: AlertsPage,
});

function AlertsPage() {
  const [rows, setRows] = useState<AlertRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAlerts()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setRows(result.data);
      })
      .catch(() => {
        if (!cancelled) setMessage("Les alertes sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page
      title="Alertes"
      lede="Le disponible, tous emplacements confondus, est comparé au seuil de l'article. Un seuil à zéro n'ouvre pas d'alerte."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {rows && rows.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Aucune alerte"
          description="Aucune matière ni aucun support fini n'est au seuil ou en dessous."
        />
      ) : null}
      {rows && rows.length > 0 ? (
        <DataTable
          caption="Articles sous le seuil"
          columns={[
            { id: "item", header: "Article", cell: (row) => row.article },
            { id: "free", header: "Disponible", align: "end", cell: (row) => `${formatQty(row.available)} ${row.unit}` },
            { id: "threshold", header: "Seuil", align: "end", cell: (row) => formatQty(row.threshold) },
            { id: "gap", header: "Manque", align: "end", cell: (row) => formatQty(row.shortage) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyIcon={Bell}
          emptyTitle="Aucune alerte"
          emptyDescription="Le passage sous le seuil ouvre une alerte."
        />
      ) : null}
    </Page>
  );
}
