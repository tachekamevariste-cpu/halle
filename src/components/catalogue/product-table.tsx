import { Link } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { DataTable } from "@/components/shell/data-table";
import { StatusBadge } from "@/components/shell/status-badge";
import { deleteArticle } from "@/features/catalogue/server";
import { UNIT_LABELS, type Article } from "@/features/catalogue/types";
import { formatQty } from "@/lib/format";

export function ProductTable({
  articles,
  canWrite,
  onChange,
  onError,
}: {
  articles: Article[];
  canWrite: boolean;
  onChange: (articles: Article[]) => void;
  onError: (message: string) => void;
}) {
  async function remove(article: Article) {
    if (!window.confirm(`Supprimer ${article.reference} ? Cette action est définitive.`)) return;
    const result = await deleteArticle({ data: { id: article.id } });
    if (!result.ok) {
      onError(result.message);
      return;
    }
    onChange(result.data);
  }

  return (
    <DataTable
      caption="Articles"
      columns={[
        {
          id: "ref",
          header: "Référence",
          cell: (row) => (
            <Link
              to="/produits/$productId"
              params={{ productId: row.id }}
              className="font-medium text-pine"
            >
              {row.reference}
            </Link>
          ),
        },
        {
          id: "name",
          header: "Désignation",
          cell: (row) => (
            <span>
              <span className="block">{row.name}</span>
              {row.categoryName ? <span className="block text-sm text-muted">{row.categoryName}</span> : null}
            </span>
          ),
        },
        { id: "unit", header: "Unité", cell: (row) => UNIT_LABELS[row.unit] },
        {
          id: "threshold",
          header: "Seuil",
          align: "end",
          cell: (row) => formatQty(row.threshold),
        },
        {
          id: "state",
          header: "État",
          cell: (row) => (
            <StatusBadge tone={row.active ? "ok" : "draft"}>{row.active ? "Actif" : "Inactif"}</StatusBadge>
          ),
        },
        {
          id: "actions",
          header: "Actions",
          cell: (row) =>
            canWrite ? (
              <span className="flex flex-wrap gap-1">
                <Link
                  to="/produits/$productId"
                  params={{ productId: row.id }}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-ink hover:bg-hover"
                >
                  Modifier
                </Link>
                <button
                  type="button"
                  onClick={() => void remove(row)}
                  className="min-h-11 rounded-md px-3 text-sm text-oxide hover:bg-hover"
                >
                  Supprimer
                </button>
              </span>
            ) : (
              <Link
                to="/produits/$productId"
                params={{ productId: row.id }}
                className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-ink hover:bg-hover"
              >
                Voir
              </Link>
            ),
        },
      ]}
      rows={articles}
      rowKey={(row) => row.id}
      emptyIcon={Package}
      emptyTitle="Aucun article"
      emptyDescription="Aucune référence pour l'instant. Chaque article a une référence unique, une unité et un seuil."
    />
  );
}