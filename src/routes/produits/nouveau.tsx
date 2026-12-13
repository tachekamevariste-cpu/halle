import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { ProductForm } from "@/components/catalogue/product-form";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { createArticle, listCategories } from "@/features/catalogue/server";
import type { ArticleDraft, Category } from "@/features/catalogue/types";

export const Route = createFileRoute("/produits/nouveau")({
  component: NewProductPage,
});

const empty: ArticleDraft = {
  reference: "",
  name: "",
  unit: "piece",
  threshold: 0,
  active: true,
  categoryId: null,
};

function NewProductPage() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), listCategories()])
      .then(([access, result]) => {
        if (cancelled) return;
        setAllowed(can(access.role, "catalogue.write"));
        if (!result.ok) {
          setMessage(result.message);
          setCategories([]);
          return;
        }
        setCategories(result.data);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Les catégories sont illisibles.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page
      title="Nouvel article"
      lede="La référence est unique. Deux fiches ne peuvent pas porter le même code, même avec une casse différente."
      actions={
        <Link to="/produits" className="inline-flex min-h-11 items-center rounded-md px-3 text-ink hover:bg-hover">
          Retour aux articles
        </Link>
      }
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {allowed === false ? (
        <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
          Votre rôle ne permet pas de modifier le référentiel.
        </p>
      ) : null}
      {allowed && categories ? (
        <ProductForm
          categories={categories}
          initial={empty}
          submitLabel="Créer l'article"
          pendingLabel="Création…"
          onSubmit={async (draft) => {
            const result = await createArticle({ data: draft });
            if (!result.ok) return result.message;
            await navigate({ to: "/produits/$productId", params: { productId: result.data.id } });
            return null;
          }}
        />
      ) : allowed === null ? (
        <p className="text-sm text-muted">Chargement…</p>
      ) : null}
    </Page>
  );
}
