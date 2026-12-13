import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Undo2 } from "lucide-react";
import { Page } from "@/components/shell/page";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import { createReturn, getReturns } from "@/features/retours/server";
import { WAY_LABELS, type ReturnWay } from "@/features/retours/rules";
import type { ReturnContext } from "@/features/retours/types";
import { formatDateTime, formatQty } from "@/lib/format";

export const Route = createFileRoute("/retours/")({
  component: ReturnsPage,
});

function ReturnsPage() {
  const [data, setData] = useState<ReturnContext | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [way, setWay] = useState<ReturnWay>("client");
  const [originId, setOriginId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [qty, setQty] = useState("");
  const [pending, setPending] = useState(false);

  const ways: ReturnWay[] = [
    ...(data?.canReturnClient ? (["client"] as const) : []),
    ...(data?.canReturnSupplier ? (["fournisseur"] as const) : []),
  ];
  const origins = data?.origins.filter((origin) => origin.way === way) ?? [];

  useEffect(() => {
    let cancelled = false;
    getReturns()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setData(result.data);
        setLocationId(result.data.locations[0]?.id ?? "");
        if (!result.data.canReturnClient && result.data.canReturnSupplier) setWay("fournisseur");
      })
      .catch(() => {
        if (!cancelled) setMessage("Les retours sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!data || originId) return;
    const first = data.origins.find((origin) => origin.way === way);
    if (!first) return;
    setOriginId(first.id);
    setLocationId(first.locationId);
  }, [data, way, originId]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const result = await createReturn({
        data: { way, originId, locationId, qty: Number(qty.replace(",", ".")) },
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setData(result.data);
      setQty("");
      setOriginId("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Le retour a été refusé.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Page
      title="Retours"
      lede="Un retour client réintègre un support déjà livré. Un retour fournisseur ressort une matière déjà reçue. Le bon d'origine ne change pas."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {data && ways.length > 0 && origins.length > 0 ? (
        <form onSubmit={onSubmit} className="grid gap-3 rounded-lg bg-surface p-5 shadow-card sm:grid-cols-2">
          <label className="text-sm text-ink">
            Sens
            <select
              value={way}
              onChange={(event) => {
                setWay(event.target.value as ReturnWay);
                setOriginId("");
              }}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
            >
              {ways.map((item) => (
                <option key={item} value={item}>{WAY_LABELS[item]}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-ink">
            Document d'origine
            <select
              value={originId}
              onChange={(event) => {
                const next = event.target.value;
                setOriginId(next);
                const origin = origins.find((item) => item.id === next);
                if (origin) setLocationId(origin.locationId);
              }}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
            >
              {origins.map((origin) => (
                <option key={origin.id} value={origin.id}>{origin.label}</option>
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
            Quantité retournée
            <input inputMode="decimal" value={qty} onChange={(event) => setQty(event.target.value)} required className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60">
              Valider le retour
            </button>
          </div>
        </form>
      ) : null}
      {data && data.returns.length === 0 ? (
        <EmptyState icon={Undo2} title="Aucun retour" description="On ne peut pas retourner plus que le livré ou le reçu. Le document d'origine reste intact." />
      ) : null}
      {data && data.returns.length > 0 ? (
        <DataTable
          caption="Retours"
          columns={[
            { id: "when", header: "Date", cell: (row) => formatDateTime(new Date(row.when)) },
            { id: "number", header: "Retour", cell: (row) => row.number },
            { id: "way", header: "Sens", cell: (row) => WAY_LABELS[row.way] },
            { id: "doc", header: "Origine", cell: (row) => row.origin },
            { id: "item", header: "Article", cell: (row) => row.article },
            { id: "qty", header: "Quantité", align: "end", cell: (row) => formatQty(row.qty) },
          ]}
          rows={data.returns}
          rowKey={(row) => row.id}
          emptyIcon={Undo2}
          emptyTitle="Aucun retour"
          emptyDescription="Chaque retour validé crée un mouvement, sans réécrire la livraison ou la réception."
        />
      ) : null}
    </Page>
  );
}
