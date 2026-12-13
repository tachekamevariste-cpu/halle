import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { ProductForm } from "@/components/catalogue/product-form";
import { StatusBadge } from "@/components/shell/status-badge";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { deleteArticle, getArticle, listCategories, updateArticle } from "@/features/catalogue/server";
import { UNIT_LABELS, type Article, type Category } from "@/features/catalogue/types";

export const Route = createFileRoute("/produits/$productId")({
  component: ProductPage,
});

function ProductPage() {
  const { productId } = Route.useParams();
  const navigate = useNavigate();
  const [article, setArticle] = useState<Article | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), getArticle({ data: productId }), listCategories()])
      .then(([access, item, groups]) => {
        if (cancelled) return;
        setCanWrite(can(access.role, "catalogue.write"));
        if (!item.ok) {
          setMessage(item.message);
          return;
        }
        setArticle(item.data);
        setCategories(groups.ok ? groups.data : []);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "L'article est illisible.");
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  return (
    <Page
      eyebrow={article?.reference}
      title={article?.name ?? "Article"}
      lede="La quantité en stock n'est pas une case de cette fiche."
      actions={
        <div className="flex items-center gap-3">
          {article ? (
            <StatusBadge tone={article.active ? "ok" : "draft"}>
              {article.active ? "Actif" : "Inactif"}
            </StatusBadge>
          ) : null}
          <Link to="/produits" className="inline-flex min-h-11 items-center rounded-md px-3 text-ink hover:bg-hover">
            Retour aux articles
          </Link>
        </div>
      }
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {saved ? <p className="text-sm text-sky">Article enregistré.</p> : null}
      {article && canWrite ? (
        <ProductForm
          key={article.id + article.reference}
          categories={categories}
          initial={{
            reference: article.reference,
            name: article.name,
            unit: article.unit,
            threshold: article.threshold,
            active: article.active,
            categoryId: article.categoryId,
          }}
          submitLabel="Enregistrer"
          pendingLabel="Enregistrement…"
          onSubmit={async (draft) => {
            setSaved(false);
            const result = await updateArticle({ data: { ...draft, id: article.id } });
            if (!result.ok) return result.message;
            setArticle(result.data);
            setSaved(true);
            return null;
          }}
        />
      ) : null}
      {article && canWrite ? (
        <button
          type="button"
          onClick={() => {
            if (!window.confirm(`Supprimer ${article.reference} ? Cette action est définitive.`)) return;
            void deleteArticle({ data: { id: article.id } }).then(async (result) => {
              if (!result.ok) {
                setMessage(result.message);
                return;
              }
              await navigate({ to: "/produits" });
            });
          }}
          className="min-h-11 self-start rounded-md px-3 text-sm text-oxide hover:bg-hover"
        >
          Supprimer cet article
        </button>
      ) : null}
      {article && !canWrite ? (
        <p className="rounded-lg bg-surface px-4 py-3 text-sm text-ink shadow-card">
          Consultation seule. Unité : {UNIT_LABELS[article.unit]}. Seuil : {article.threshold}.
        </p>
      ) : null}
    </Page>
  );
}
