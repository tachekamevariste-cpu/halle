import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { CategoryPanel } from "@/components/catalogue/category-panel";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";
import { listCategories } from "@/features/catalogue/server";
import type { Category } from "@/features/catalogue/types";

export const Route = createFileRoute("/categories/")({
  component: CategoriesPage,
});

function CategoriesPage() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), listCategories()])
      .then(([access, result]) => {
        if (cancelled) return;
        setCanWrite(can(access.role, "catalogue.write"));
        if (!result.ok) {
          setCategories([]);
          setMessage(result.message);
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
    <Page title="Catégories" lede="Matières, grands formats, textile, finition et supports finis. Une catégorie range, elle ne porte pas de quantité.">
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {categories ? (
        <CategoryPanel categories={categories} canWrite={canWrite} onChange={setCategories} />
      ) : (
        <p className="text-sm text-muted">Chargement…</p>
      )}
    </Page>
  );
}
