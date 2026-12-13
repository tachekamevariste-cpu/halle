import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ClipboardCheck } from "lucide-react";
import { Page } from "@/components/shell/page";
import { StatusBadge } from "@/components/shell/status-badge";
import { EmptyState } from "@/components/shell/empty-state";
import { addInventoryLine, getInventories, openInventory, setCount, validateInventory } from "@/features/inventaires/server";
import { gap } from "@/features/inventaires/rules";
import type { InventoryContext } from "@/features/inventaires/types";
import { formatDate, formatQty } from "@/lib/format";

export const Route = createFileRoute("/inventaires/")({
  component: InventoriesPage,
});

function InventoriesPage() {
  const [data, setData] = useState<InventoryContext | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [locationId, setLocationId] = useState("");
  const [articleId, setArticleId] = useState("");
  const [motif, setMotif] = useState("");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getInventories()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setData(result.data);
        setLocationId(result.data.locations[0]?.id ?? "");
        setArticleId(result.data.articles[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setMessage("Les inventaires sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function run(action: Promise<{ ok: true; data: InventoryContext } | { ok: false; message: string }>) {
    setPending(true);
    setMessage(null);
    try {
      const result = await action;
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setData(result.data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "L'inventaire a été refusé.");
    } finally {
      setPending(false);
    }
  }

  function onOpen(event: FormEvent) {
    event.preventDefault();
    void run(openInventory({ data: { locationId } }));
  }

  const drafts = data?.inventories.filter((item) => item.status === "brouillon") ?? [];
  const done = data?.inventories.filter((item) => item.status === "valide") ?? [];

  return (
    <Page
      title="Inventaires"
      lede="On compte un emplacement. Seul l'écart entre le compté et le théorique devient un ajustement, avec un motif. L'historique ne se réécrit pas."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {data?.canCount ? (
        <form onSubmit={onOpen} className="flex flex-wrap items-end gap-3 rounded-lg bg-surface p-5 shadow-card">
          <label className="min-w-64 flex-1 text-sm text-ink">
            Emplacement
            <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3">
              {data.locations.map((place) => (
                <option key={place.id} value={place.id}>{place.label}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={pending} className="min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60">
            Ouvrir le comptage
          </button>
        </form>
      ) : null}
      {data && drafts.length === 0 && done.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="Aucun inventaire" description="Le comptage compare le théorique au compté, sans effacer les mouvements passés." />
      ) : null}
      {drafts.map((inventory) => (
        <article key={inventory.id} className="rounded-lg bg-surface p-5 shadow-card">
          <header className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl text-ink">{inventory.number}</h2>
            <StatusBadge tone="draft">Brouillon</StatusBadge>
            <p className="text-sm text-muted">{inventory.location} · {formatDate(new Date(inventory.createdAt))}</p>
          </header>
          <ul className="mt-4 flex flex-col gap-3">
            {inventory.lines.map((line) => {
              const typed = counts[line.id] ?? (line.counted === null ? "" : String(line.counted));
              const counted = Number(typed.replace(",", "."));
              const delta = Number.isFinite(counted) ? gap(line.theoretical, counted) : null;
              return (
                <li key={line.id} className="grid gap-2 border-b border-line pb-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
                  <p className="text-sm text-ink">{line.article}</p>
                  <p className="text-sm text-muted">Théorique {formatQty(line.theoretical)}</p>
                  <label className="text-sm text-ink">
                    Compté
                    <input
                      inputMode="decimal"
                      value={typed}
                      onChange={(event) => setCounts((current) => ({ ...current, [line.id]: event.target.value }))}
                      className="mt-1 min-h-11 w-28 rounded-md border border-line bg-bg px-3"
                    />
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm tabular-nums text-muted">
                      {delta === null ? "Écart —" : `Écart ${formatQty(delta)}`}
                    </span>
                    {data?.canCount ? (
                      <button
                        type="button"
                        disabled={pending}
                        className="min-h-11 rounded-md border border-line px-3 text-sm"
                        onClick={() => void run(setCount({ data: { lineId: line.id, counted } }))}
                      >
                        Noter
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {data?.canCount ? (
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <label className="min-w-56 flex-1 text-sm text-ink">
                Article trouvé
                <select value={articleId} onChange={(event) => setArticleId(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3">
                  {data.articles.map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={pending}
                className="min-h-11 rounded-md border border-line px-3"
                onClick={() => void run(addInventoryLine({ data: { inventoryId: inventory.id, articleId, counted: 0 } }))}
              >
                Ajouter à 0
              </button>
            </div>
          ) : null}
          {data?.canValidate ? (
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <label className="min-w-56 flex-1 text-sm text-ink">
                Motif
                <input value={motif} onChange={(event) => setMotif(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3" />
              </label>
              <button
                type="button"
                disabled={pending}
                className="min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60"
                onClick={() => void run(validateInventory({ data: { inventoryId: inventory.id, motif } }))}
              >
                Valider
              </button>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Le responsable stock ou l'administrateur valide l'écart.</p>
          )}
        </article>
      ))}
      {done.map((inventory) => {
        const total = inventory.lines.reduce((sum, line) => sum + gap(line.theoretical, line.counted ?? line.theoretical), 0);
        return (
          <article key={inventory.id} className="rounded-lg bg-surface p-5 shadow-card">
            <header className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl text-ink">{inventory.number}</h2>
              <StatusBadge tone="ok">Validé</StatusBadge>
              <p className="text-sm text-muted">
                {inventory.location} · écart {formatQty(total)} · {inventory.motif}
              </p>
            </header>
          </article>
        );
      })}
    </Page>
  );
}
