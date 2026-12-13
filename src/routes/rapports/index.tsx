import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3 } from "lucide-react";
import { Page } from "@/components/shell/page";
import { Stat } from "@/components/shell/stat";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import { getAlerts } from "@/features/alertes/server";
import type { AlertRow } from "@/features/alertes/types";
import { getReport } from "@/features/rapports/server";
import type { Report } from "@/features/rapports/types";
import { KIND_LABELS, isKind } from "@/features/stock/rules";
import { formatDateTime, formatQty } from "@/lib/format";

export const Route = createFileRoute("/rapports/")({
  component: ReportsPage,
});

function labelOf(kind: string): string {
  return isKind(kind) ? KIND_LABELS[kind] : kind;
}

function ReportsPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getReport()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setReport(result.data);
      })
      .catch(() => {
        if (!cancelled) setMessage("Les rapports sont illisibles.");
      });
    getAlerts()
      .then((result) => {
        if (!cancelled && result.ok) setAlerts(result.data);
      })
      .catch(() => {
        if (!cancelled) setAlerts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const consumed = report?.kinds.find((row) => row.kind === "consommation_atelier");

  return (
    <Page
      title="Rapports"
      lede="Lecture seule. Stock, consommations atelier, réceptions, livraisons et ruptures. Aucune saisie depuis cet écran."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {report ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Réceptions du jour" value={formatQty(report.receiptsToday)} hint="Mouvements d'entrée" />
          <Stat label="Livraisons du jour" value={formatQty(report.deliveriesToday)} hint="Sorties vente" />
          <Stat label="Consommations" value={formatQty(consumed?.qty ?? 0)} hint={`${formatQty(consumed?.lines ?? 0)} lignes`} />
          <Stat label="Ruptures" value={formatQty(alerts.length)} hint="Au seuil ou en dessous" tone={alerts.length > 0 ? "oxide" : "ink"} />
        </section>
      ) : null}
      {report && report.stock.length === 0 ? (
        <EmptyState icon={BarChart3} title="Aucun stock à lire" description="Les états apparaîtront dès qu'un article est actif." />
      ) : null}
      {report && report.stock.length > 0 ? (
        <DataTable
          caption="État de stock"
          columns={[
            { id: "item", header: "Article", cell: (row) => row.article },
            { id: "qty", header: "Disponible", align: "end", cell: (row) => `${formatQty(row.available)} ${row.unit}` },
          ]}
          rows={report.stock}
          rowKey={(row) => row.id}
          emptyIcon={BarChart3}
          emptyTitle="Aucun stock"
          emptyDescription="Rien à afficher."
        />
      ) : null}
      {report && report.kinds.length > 0 ? (
        <DataTable
          caption="Mouvements cumulés"
          columns={[
            { id: "kind", header: "Type", cell: (row) => labelOf(row.kind) },
            { id: "lines", header: "Lignes", align: "end", cell: (row) => formatQty(row.lines) },
            { id: "qty", header: "Quantité", align: "end", cell: (row) => formatQty(row.qty) },
          ]}
          rows={report.kinds}
          rowKey={(row) => row.kind}
          emptyIcon={BarChart3}
          emptyTitle="Aucun mouvement"
          emptyDescription="Les consommations, achats et livraisons se cumulent ici."
        />
      ) : null}
      {alerts.length > 0 ? (
        <DataTable
          caption="Ruptures"
          columns={[
            { id: "item", header: "Article", cell: (row) => row.article },
            { id: "free", header: "Disponible", align: "end", cell: (row) => formatQty(row.available) },
            { id: "threshold", header: "Seuil", align: "end", cell: (row) => formatQty(row.threshold) },
          ]}
          rows={alerts}
          rowKey={(row) => row.id}
          emptyIcon={BarChart3}
          emptyTitle="Aucune rupture"
          emptyDescription="Rien sous le seuil."
        />
      ) : null}
      {report && report.recent.length > 0 ? (
        <DataTable
          caption="Derniers mouvements"
          columns={[
            { id: "when", header: "Date", cell: (row) => formatDateTime(new Date(row.when)) },
            { id: "kind", header: "Type", cell: (row) => labelOf(row.kind) },
            { id: "item", header: "Article", cell: (row) => row.article },
            { id: "qty", header: "Quantité", align: "end", cell: (row) => formatQty(row.qty) },
          ]}
          rows={report.recent}
          rowKey={(row) => row.id}
          emptyIcon={BarChart3}
          emptyTitle="Aucun mouvement"
          emptyDescription="L'historique reste lisible, sans réécriture."
        />
      ) : null}
    </Page>
  );
}
