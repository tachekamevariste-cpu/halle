import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bell, ArrowLeftRight } from "lucide-react";
import { Page } from "@/components/shell/page";
import { Stat } from "@/components/shell/stat";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import { countActiveArticles } from "@/features/catalogue/server";
import { getAlerts } from "@/features/alertes/server";
import type { AlertRow } from "@/features/alertes/types";
import { getReport } from "@/features/rapports/server";
import type { RecentMove } from "@/features/rapports/types";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import type { RoleKey } from "@/features/identite/types";
import { KIND_LABELS, isKind } from "@/features/stock/rules";
import { formatDate, formatDateTime, formatQty } from "@/lib/format";

export const Route = createFileRoute("/")({
  component: DashboardPage,
});

function DashboardPage() {
  const today = formatDate(new Date());
  const [references, setReferences] = useState(0);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [receiptsToday, setReceiptsToday] = useState(0);
  const [deliveriesToday, setDeliveriesToday] = useState(0);
  const [recent, setRecent] = useState<RecentMove[]>([]);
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
    countActiveArticles()
      .then((count) => {
        if (!cancelled) setReferences(count);
      })
      .catch(() => {
        if (!cancelled) setReferences(0);
      });
    getReport()
      .then((result) => {
        if (cancelled || !result.ok) return;
        setReceiptsToday(result.data.receiptsToday);
        setDeliveriesToday(result.data.deliveriesToday);
        setRecent(result.data.recent);
      })
      .catch(() => {
        if (!cancelled) setRecent([]);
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

  const showReferences = can(role, "catalogue.write") || can(role, "users.manage") || can(role, "reports.read");
  const showThreshold = can(role, "stock.read");
  const showReceipts = can(role, "purchases.write") || can(role, "stock.move") || can(role, "reports.read");
  const showDeliveries = can(role, "sales.write") || can(role, "stock.move") || can(role, "reports.read");
  const showMoves = can(role, "stock.move") || can(role, "stock.adjust") || can(role, "reports.read");
  const lede = can(role, "purchases.write") && !can(role, "sales.write")
    ? "Vos commandes fournisseur, le reste à recevoir et les matières sous le seuil."
    : can(role, "sales.write") && !can(role, "purchases.write")
      ? "Vos commandes client, le reste à livrer et le disponible des supports finis."
      : can(role, "stock.move") && !can(role, "purchases.write") && !can(role, "sales.write")
        ? "Ce qu'il faut réceptionner, ranger et livrer aujourd'hui."
        : can(role, "reports.read") && !can(role, "stock.move") && !can(role, "catalogue.write")
          ? "Les chiffres du jour, en lecture seule."
          : "Références, seuils, réceptions et livraisons de l'atelier.";

  return (
    <Page eyebrow="Atelier d'impression" title="Tableau de bord" lede={lede}>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {showReferences ? <Stat label="Références" value={formatQty(references)} hint="Articles actifs" /> : null}
        {showThreshold ? (
          <Stat
            label="Sous le seuil"
            value={formatQty(alerts.length)}
            hint={alerts.length === 0 ? "Rien en rupture" : "Disponible au seuil ou en dessous"}
          />
        ) : null}
        {showReceipts ? <Stat label="Réceptions du jour" value={formatQty(receiptsToday)} hint={today} /> : null}
        {showDeliveries ? (
          <Stat
            label="Livraisons du jour"
            value={formatQty(deliveriesToday)}
            hint={deliveriesToday === 0 ? "Rien n'est sorti" : "Sorties vente"}
          />
        ) : null}
      </section>
      {showThreshold ? (
      <section className="grid min-w-0 gap-4 lg:grid-cols-5">
        <div className="min-w-0 rounded-lg bg-surface shadow-card lg:col-span-2">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-medium text-ink">Alertes ouvertes</h2>
          </div>
          {alerts.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="Aucune alerte"
              description="Aucune matière ni aucun support fini n'est au seuil ou en dessous."
            />
          ) : (
            <ul className="flex flex-col">
              {alerts.slice(0, 6).map((alert) => (
                <li key={alert.id} className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3 text-sm last:border-0">
                  <span className="text-ink">{alert.article}</span>
                  <span className="shrink-0 tabular-nums text-oxide">
                    {formatQty(alert.available)} / {formatQty(alert.threshold)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {showMoves ? (
        <div className="min-w-0 lg:col-span-3">
          <DataTable
            caption="Derniers mouvements"
            columns={[
              { id: "when", header: "Date", cell: (row) => formatDateTime(new Date(row.when)) },
              { id: "type", header: "Type", cell: (row) => (isKind(row.kind) ? KIND_LABELS[row.kind] : row.kind) },
              { id: "item", header: "Article", cell: (row) => row.article },
              { id: "qty", header: "Quantité", align: "end", cell: (row) => formatQty(row.qty) },
            ]}
            rows={recent}
            rowKey={(row) => row.id}
            emptyIcon={ArrowLeftRight}
            emptyTitle="Aucun mouvement"
            emptyDescription="Les entrées, sorties, retours et ajustements resteront lisibles ici, sans réécriture."
          />
        </div>
        ) : null}
      </section>
      ) : null}
    </Page>
  );
}
