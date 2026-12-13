import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";
import { Page } from "@/components/shell/page";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import {
  KIND_LABELS,
  MOVEMENT_KINDS,
  isAdjustment,
  isDocumentKind,
  type MovementKind,
} from "@/features/stock/rules";
import { getStockContext, listMovements, recordMovement } from "@/features/stock/server";
import type { MovementRow, StockContext } from "@/features/stock/types";
import { formatDateTime, formatQty } from "@/lib/format";

export const Route = createFileRoute("/mouvements/")({
  component: MovementsPage,
});

function MovementsPage() {
  const [context, setContext] = useState<StockContext | null>(null);
  const [rows, setRows] = useState<MovementRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [kind, setKind] = useState<MovementKind>("consommation_atelier");
  const [articleId, setArticleId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [qty, setQty] = useState("");
  const [motif, setMotif] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getStockContext(), listMovements()])
      .then(([ctx, journal]) => {
        if (cancelled) return;
        if (!ctx.ok) {
          setMessage(ctx.message);
          return;
        }
        setContext(ctx.data);
        setArticleId(ctx.data.articles[0]?.id ?? "");
        setLocationId(ctx.data.locations[0]?.id ?? "");
        setDestinationId(ctx.data.locations[1]?.id ?? ctx.data.locations[0]?.id ?? "");
        if (journal.ok) setRows(journal.data);
        else setMessage(journal.message);
      })
      .catch(() => {
        if (!cancelled) setMessage("Les mouvements sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const writable =
    context &&
    (isAdjustment(kind) ? context.canAdjust : context.canMove) &&
    context.articles.length > 0 &&
    context.locations.length > 0;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const result = await recordMovement({
        data: {
          kind,
          articleId,
          locationId,
          destinationId: kind === "transfert" ? destinationId : undefined,
          qty: Number(qty.replace(",", ".")),
          motif,
        },
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setRows(result.data);
      setQty("");
      setMotif("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Le mouvement a été refusé.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Page
      title="Mouvements"
      lede="Consommation atelier, entrée de support fini et transfert. La réception, la livraison et le retour se saisissent sur leur bon."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {context && !context.canMove && !context.canAdjust ? (
        <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
          Vous consultez le journal. Votre rôle ne permet pas d'écrire un mouvement.
        </p>
      ) : null}
      {writable ? (
        <form onSubmit={onSubmit} className="grid gap-3 rounded-lg bg-surface p-5 shadow-card sm:grid-cols-2">
          <label className="text-sm text-ink">
            Type
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value as MovementKind)}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
            >
              {MOVEMENT_KINDS.filter((item) => !isDocumentKind(item)).filter((item) =>
                isAdjustment(item) ? context.canAdjust : context.canMove,
              ).map((item) => (
                <option key={item} value={item}>
                  {KIND_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-ink">
            Article
            <select
              value={articleId}
              onChange={(event) => setArticleId(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
            >
              {context.articles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-ink">
            {kind === "transfert" ? "Depuis" : "Emplacement"}
            <select
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
            >
              {context.locations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          {kind === "transfert" ? (
            <label className="text-sm text-ink">
              Vers
              <select
                value={destinationId}
                onChange={(event) => setDestinationId(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
              >
                {context.locations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="text-sm text-ink">
              Quantité
              <input
                inputMode="decimal"
                value={qty}
                onChange={(event) => setQty(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
                required
              />
            </label>
          )}
          {kind === "transfert" ? (
            <label className="text-sm text-ink">
              Quantité
              <input
                inputMode="decimal"
                value={qty}
                onChange={(event) => setQty(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
                required
              />
            </label>
          ) : null}
          {isAdjustment(kind) ? (
            <label className="text-sm text-ink sm:col-span-2">
              Motif
              <input
                value={motif}
                onChange={(event) => setMotif(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
                required
              />
            </label>
          ) : null}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60"
            >
              Valider le mouvement
            </button>
          </div>
        </form>
      ) : null}
      {rows && rows.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="Aucune écriture"
          description="Réception, consommation atelier et entrée de support fini s'afficheront ici."
        />
      ) : null}
      {rows && rows.length > 0 ? (
        <DataTable
          caption="Mouvements"
          columns={[
            {
              id: "when",
              header: "Date",
              cell: (row) => formatDateTime(new Date(row.when)),
            },
            { id: "kind", header: "Type", cell: (row) => KIND_LABELS[row.kind] },
            { id: "item", header: "Article", cell: (row) => row.article },
            { id: "place", header: "Emplacement", cell: (row) => row.location },
            {
              id: "qty",
              header: "Quantité",
              align: "end",
              cell: (row) => formatQty(row.signedQty),
            },
            { id: "actor", header: "Auteur", cell: (row) => row.actor },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyIcon={ArrowLeftRight}
          emptyTitle="Aucune écriture"
          emptyDescription="Les mouvements validés restent dans ce journal."
        />
      ) : null}
    </Page>
  );
}
