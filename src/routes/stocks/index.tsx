import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Boxes } from "lucide-react";
import { Page } from "@/components/shell/page";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import { listBalances } from "@/features/stock/server";
import type { BalanceRow } from "@/features/stock/types";
import { formatQty } from "@/lib/format";

export const Route = createFileRoute("/stocks/")({
  component: StockPage,
});

function StockPage() {
  const [rows, setRows] = useState<BalanceRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listBalances()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          setRows([]);
          return;
        }
        setRows(result.data);
      })
      .catch(() => {
        if (!cancelled) setMessage("Le stock est illisible.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page
      title="Disponible"
      lede="Solde par article et par emplacement. Il vient des mouvements, jamais d'un chiffre tapé à la main."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {rows && rows.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="Aucun solde"
          description="Le stock apparaîtra au premier mouvement validé."
        />
      ) : null}
      {rows && rows.length > 0 ? (
        <DataTable
          caption="Stock"
          columns={[
            { id: "ref", header: "Référence", cell: (row) => row.reference },
            { id: "name", header: "Article", cell: (row) => row.name },
            { id: "place", header: "Emplacement", cell: (row) => row.location },
            { id: "onhand", header: "En stock", align: "end", cell: (row) => formatQty(row.onHand) },
            { id: "reserved", header: "Réservé", align: "end", cell: (row) => formatQty(row.reserved) },
            { id: "free", header: "Disponible", align: "end", cell: (row) => formatQty(row.available) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyIcon={Boxes}
          emptyTitle="Aucun solde"
          emptyDescription="Le stock apparaîtra au premier mouvement validé."
        />
      ) : null}
    </Page>
  );
}
