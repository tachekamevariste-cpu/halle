import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Receipt } from "lucide-react";
import { Page } from "@/components/shell/page";
import { StatusBadge } from "@/components/shell/status-badge";
import { EmptyState } from "@/components/shell/empty-state";
import { addSaleLine, cancelSale, confirmSale, createSale, getSales } from "@/features/ventes/server";
import { STATUS_LABELS, type OrderStatus } from "@/features/ventes/rules";
import type { SaleContext } from "@/features/ventes/types";
import { formatDate, formatQty } from "@/lib/format";

export const Route = createFileRoute("/ventes/")({
  component: SalesPage,
});

const tone: Record<OrderStatus, "ok" | "wait" | "alert" | "draft"> = {
  brouillon: "draft",
  confirmee: "wait",
  partielle: "wait",
  soldee: "ok",
  annulee: "alert",
};

function SalesPage() {
  const [data, setData] = useState<SaleContext | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [articleId, setArticleId] = useState("");
  const [qty, setQty] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSales()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setData(result.data);
        setCustomerId(result.data.customers[0]?.id ?? "");
        setArticleId(result.data.articles[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setMessage("Les ventes sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function run(action: Promise<{ ok: true; data: SaleContext } | { ok: false; message: string }>) {
    setPending(true);
    setMessage(null);
    try {
      const result = await action;
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setData(result.data);
      setQty("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "L'action a échoué.");
    } finally {
      setPending(false);
    }
  }

  function onCreate(event: FormEvent) {
    event.preventDefault();
    void run(createSale({ data: { customerId, articleId, qty: Number(qty.replace(",", ".")) } }));
  }

  return (
    <Page
      title="Ventes"
      lede="Une commande confirmée ne sort rien. Seule la livraison, dans la limite du disponible, fait sortir le support fini."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {data?.canSell ? (
        <form onSubmit={onCreate} className="grid gap-3 rounded-lg bg-surface p-5 shadow-card sm:grid-cols-2">
          <label className="text-sm text-ink">
            Client
            <select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3">
              {data.customers.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-ink">
            Article
            <select value={articleId} onChange={(event) => setArticleId(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3">
              {data.articles.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-ink">
            Quantité commandée
            <input inputMode="decimal" value={qty} onChange={(event) => setQty(event.target.value)} required className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3" />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={pending} className="min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60">
              Créer le brouillon
            </button>
          </div>
        </form>
      ) : null}
      {data && data.orders.length === 0 ? (
        <EmptyState icon={Receipt} title="Aucune commande de vente" description="Le brouillon se confirme ensuite. Le stock ne bouge pas." />
      ) : null}
      <div className="flex flex-col gap-4">
        {data?.orders.map((order) => (
          <article key={order.id} className="rounded-lg bg-surface p-5 shadow-card">
            <header className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl text-ink">{order.number}</h2>
              <StatusBadge tone={tone[order.status]}>{STATUS_LABELS[order.status]}</StatusBadge>
              <p className="text-sm text-muted">{order.customer} · {formatDate(new Date(order.createdAt))}</p>
            </header>
            <ul className="mt-3 flex flex-col gap-1 text-sm">
              {order.lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-3">
                  <span>{line.article}</span>
                  <span className="tabular-nums text-muted">{formatQty(line.shipped)} / {formatQty(line.ordered)}</span>
                </li>
              ))}
            </ul>
            {data.canSell && order.status === "brouillon" ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={pending} className="min-h-11 rounded-md bg-pine px-4 text-on-pine" onClick={() => void run(confirmSale({ data: { orderId: order.id } }))}>
                  Confirmer
                </button>
                <button type="button" disabled={pending} className="min-h-11 rounded-md px-4 text-oxide" onClick={() => void run(cancelSale({ data: { orderId: order.id } }))}>
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={pending}
                  className="min-h-11 rounded-md border border-line px-4"
                  onClick={() => void run(addSaleLine({ data: { orderId: order.id, articleId, qty: Number(qty.replace(",", ".")) || 1 } }))}
                >
                  Ajouter la ligne du formulaire
                </button>
              </div>
            ) : null}
            {data.canSell && (order.status === "confirmee" || order.status === "partielle") && order.lines.every((line) => line.shipped === 0) ? (
              <button type="button" disabled={pending} className="mt-4 min-h-11 rounded-md px-4 text-oxide" onClick={() => void run(cancelSale({ data: { orderId: order.id } }))}>
                Annuler
              </button>
            ) : null}
          </article>
        ))}
      </div>
    </Page>
  );
}
