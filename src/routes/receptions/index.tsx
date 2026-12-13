import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PackageOpen } from "lucide-react";
import { Page } from "@/components/shell/page";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import { getPurchases, receivePurchase } from "@/features/achats/server";
import type { PurchaseContext } from "@/features/achats/types";
import { formatDateTime, formatQty } from "@/lib/format";

export const Route = createFileRoute("/receptions/")({
  component: ReceiptsPage,
});

function ReceiptsPage() {
  const [data, setData] = useState<PurchaseContext | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [lineId, setLineId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [qty, setQty] = useState("");
  const [pending, setPending] = useState(false);

  const openLines =
    data?.orders
      .filter((order) => order.status === "confirmee" || order.status === "partielle")
      .flatMap((order) =>
        order.lines
          .filter((line) => line.received + 0.0005 < line.ordered)
          .map((line) => ({
            id: line.id,
            label: `${order.number} — ${line.article} — reste ${formatQty(line.ordered - line.received)}`,
          })),
      ) ?? [];

  useEffect(() => {
    let cancelled = false;
    getPurchases()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setData(result.data);
        setLocationId(result.data.locations[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setMessage("Les réceptions sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (lineId || !data) return;
    const first = data.orders
      .filter((order) => order.status === "confirmee" || order.status === "partielle")
      .flatMap((order) => order.lines.filter((line) => line.received + 0.0005 < line.ordered))[0];
    if (first) setLineId(first.id);
  }, [data, lineId]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const result = await receivePurchase({
        data: { lineId, locationId, qty: Number(qty.replace(",", ".")) },
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setData(result.data);
      setQty("");
      setLineId("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La réception a été refusée.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Page title="Réceptions" lede="La quantité reçue entre à l'emplacement choisi. Une réception partielle laisse un reste à recevoir.">
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {data?.canReceive && openLines.length > 0 ? (
        <form onSubmit={onSubmit} className="grid gap-3 rounded-lg bg-surface p-5 shadow-card sm:grid-cols-2">
          <label className="text-sm text-ink sm:col-span-2">
            Ligne à recevoir
            <select value={lineId} onChange={(event) => setLineId(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3">
              {openLines.map((line) => (
                <option key={line.id} value={line.id}>{line.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-ink">
            Emplacement
            <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3">
              {data.locations.map((place) => (
                <option key={place.id} value={place.id}>{place.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-ink">
            Quantité reçue
            <input inputMode="decimal" value={qty} onChange={(event) => setQty(event.target.value)} required className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60">
              Réceptionner
            </button>
          </div>
        </form>
      ) : null}
      {data && data.receipts.length === 0 ? (
        <EmptyState icon={PackageOpen} title="Aucune réception" description="Confirmez d'abord une commande, puis réceptionnez-la ici." />
      ) : null}
      {data && data.receipts.length > 0 ? (
        <DataTable
          caption="Réceptions"
          columns={[
            { id: "when", header: "Date", cell: (row) => formatDateTime(new Date(row.when)) },
            { id: "order", header: "Commande", cell: (row) => row.number },
            { id: "item", header: "Article", cell: (row) => row.article },
            { id: "place", header: "Emplacement", cell: (row) => row.location },
            { id: "qty", header: "Quantité", align: "end", cell: (row) => formatQty(row.qty) },
          ]}
          rows={data.receipts}
          rowKey={(row) => row.id}
          emptyIcon={PackageOpen}
          emptyTitle="Aucune réception"
          emptyDescription="Chaque quantité reçue crée un mouvement d'entrée."
        />
      ) : null}
    </Page>
  );
}
