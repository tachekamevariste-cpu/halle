import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { ProductTable } from "@/components/catalogue/product-table";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { listArticles } from "@/features/catalogue/server";
import type { Article } from "@/features/catalogue/types";

export const Route = createFileRoute("/produits/")({
  component: ProductsPage,
});

function ProductsPage() {
  const [articles, setArticles] = useState<Article[] | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), listArticles()])
      .then(([access, result]) => {
        if (cancelled) return;
        setCanWrite(can(access.role, "catalogue.write"));
        if (!result.ok) {
          setArticles([]);
          setMessage(result.message);
          return;
        }
        setArticles(result.data);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Les articles sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const needle = query.trim().toLowerCase();
  const visible = (articles ?? []).filter((article) => {
    if (!needle) return true;
    return (
      article.reference.toLowerCase().includes(needle) ||
      article.name.toLowerCase().includes(needle) ||
      (article.categoryName ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <Page
      title="Articles"
      lede="Papiers, encres, bâches, films et supports finis. Le stock ne se saisit pas sur la fiche : il viendra des mouvements."
      actions={
        canWrite ? (
          <Link
            to="/produits/nouveau"
            className="inline-flex min-h-11 items-center rounded-md bg-pine px-4 text-on-pine"
          >
            Nouvel article
          </Link>
        ) : null
      }
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {!canWrite && articles ? (
        <p className="rounded-lg bg-surface px-4 py-3 text-sm text-muted shadow-card">
          Consultation seule. Modifier et supprimer sont réservés à l'administrateur et au responsable stock.
        </p>
      ) : null}
      <label className="block max-w-sm text-sm text-ink">
        Filtrer
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="mt-1 min-h-11 w-full rounded-md border border-line bg-surface px-3 text-ink"
        />
      </label>
      {articles ? (
        <ProductTable
          articles={visible}
          canWrite={canWrite}
          onChange={setArticles}
          onError={setMessage}
        />
      ) : (
        <p className="text-sm text-muted">Chargement…</p>
      )}
    </Page>
  );
}
