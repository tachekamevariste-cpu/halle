import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { Page } from "@/components/shell/page";
import { StatusBadge } from "@/components/shell/status-badge";
import { EmptyState } from "@/components/shell/empty-state";
import { addPurchaseLine, cancelPurchase, confirmPurchase, createPurchase, getPurchases } from "@/features/achats/server";
import { STATUS_LABELS, type OrderStatus } from "@/features/achats/rules";
import type { PurchaseContext } from "@/features/achats/types";
import { formatDate, formatQty } from "@/lib/format";

export const Route = createFileRoute("/achats/")({
  component: PurchasesPage,
});

const tone: Record<OrderStatus, "ok" | "wait" | "alert" | "draft"> = {
  brouillon: "draft",
  confirmee: "wait",
  partielle: "wait",
  soldee: "ok",
  annulee: "alert",
};

function PurchasesPage() {
  const [data, setData] = useState<PurchaseContext | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [articleId, setArticleId] = useState("");
  const [qty, setQty] = useState("");
  const [pending, setPending] = useState(false);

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
        setSupplierId(result.data.suppliers[0]?.id ?? "");
        setArticleId(result.data.articles[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setMessage("Les achats sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function run(action: Promise<{ ok: true; data: PurchaseContext } | { ok: false; message: string }>) {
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
    void run(createPurchase({ data: { supplierId, articleId, qty: Number(qty.replace(",", ".")) } }));
  }

  return (
    <Page
      title="Achats"
      lede="Une commande confirmée ne met rien en stock. Seule la réception, sur l'écran Réceptions, fait entrer la matière."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {data?.canBuy ? (
        <form onSubmit={onCreate} className="grid gap-3 rounded-lg bg-surface p-5 shadow-card sm:grid-cols-2">
          <label className="text-sm text-ink">
            Fournisseur
            <select value={supplierId} onChange={(event) => setSupplierId(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3">
              {data.suppliers.map((item) => (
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
        <EmptyState icon={ShoppingBag} title="Aucune commande d'achat" description="Le brouillon se confirme ensuite. Le stock ne bouge pas." />
      ) : null}
      <div className="flex flex-col gap-4">
        {data?.orders.map((order) => (
          <article key={order.id} className="rounded-lg bg-surface p-5 shadow-card">
            <header className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl text-ink">{order.number}</h2>
              <StatusBadge tone={tone[order.status]}>{STATUS_LABELS[order.status]}</StatusBadge>
              <p className="text-sm text-muted">{order.supplier} · {formatDate(new Date(order.createdAt))}</p>
            </header>
            <ul className="mt-3 flex flex-col gap-1 text-sm">
              {order.lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-3">
                  <span>{line.article}</span>
                  <span className="tabular-nums text-muted">{formatQty(line.received)} / {formatQty(line.ordered)}</span>
                </li>
              ))}
            </ul>
            {data.canBuy && order.status === "brouillon" ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={pending} className="min-h-11 rounded-md bg-pine px-4 text-on-pine" onClick={() => void run(confirmPurchase({ data: { orderId: order.id } }))}>
                  Confirmer
                </button>
                <button type="button" disabled={pending} className="min-h-11 rounded-md px-4 text-oxide" onClick={() => void run(cancelPurchase({ data: { orderId: order.id } }))}>
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={pending}
                  className="min-h-11 rounded-md border border-line px-4"
                  onClick={() => void run(addPurchaseLine({ data: { orderId: order.id, articleId, qty: Number(qty.replace(",", ".")) || 1 } }))}
                >
                  Ajouter la ligne du formulaire
                </button>
              </div>
            ) : null}
            {data.canBuy && (order.status === "confirmee" || order.status === "partielle") && order.lines.every((line) => line.received === 0) ? (
              <button type="button" disabled={pending} className="mt-4 min-h-11 rounded-md px-4 text-oxide" onClick={() => void run(cancelPurchase({ data: { orderId: order.id } }))}>
                Annuler
              </button>
            ) : null}
          </article>
        ))}
      </div>
    </Page>
  );
}
