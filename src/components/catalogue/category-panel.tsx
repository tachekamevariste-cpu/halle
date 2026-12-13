import { useState, type FormEvent } from "react";
import { Tags } from "lucide-react";
import { DataTable } from "@/components/shell/data-table";
import { createCategory, deleteCategory, renameCategory } from "@/features/catalogue/server";
import type { Category } from "@/features/catalogue/types";
import { formatQty } from "@/lib/format";

export function CategoryPanel({
  categories,
  canWrite,
  onChange,
}: {
  categories: Category[];
  canWrite: boolean;
  onChange: (categories: Category[]) => void;
}) {
  const [name, setName] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const result = await createCategory({ data: { name } });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setName("");
      onChange(result.data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La catégorie n'a pas pu être créée.");
    } finally {
      setPending(false);
    }
  }

  async function rename(category: Category, next: string) {
    if (next.trim() === category.name) return;
    setMessage(null);
    const result = await renameCategory({ data: { id: category.id, name: next } });
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    onChange(result.data);
  }

  async function remove(category: Category) {
    if (!window.confirm(`Supprimer la catégorie ${category.name} ?`)) return;
    setMessage(null);
    const result = await deleteCategory({ data: { id: category.id } });
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    onChange(result.data);
  }

  return (
    <div className="flex flex-col gap-4">
      {canWrite ? (
        <form onSubmit={add} className="rounded-lg bg-surface p-5 shadow-card">
          <h2 className="font-display text-xl text-ink">Nouvelle catégorie</h2>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label className="block flex-1 text-sm text-ink">
              Nom
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink"
                maxLength={80}
              />
            </label>
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 rounded-md bg-pine px-4 text-on-pine sm:self-end disabled:opacity-60"
            >
              {pending ? "Création…" : "Ajouter"}
            </button>
          </div>
          <p className="mt-3 text-sm text-muted">
            Le nom se change dans la liste, puis Enregistrer. Supprimer est refusé tant qu'un article y est classé.
          </p>
        </form>
      ) : (
        <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
          Votre rôle ne permet pas de modifier le référentiel.
        </p>
      )}
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      <DataTable
        caption="Catégories"
        columns={[
          {
            id: "name",
            header: "Nom",
            cell: (row) =>
              canWrite ? (
                <input
                  aria-label={`Nom de ${row.name}`}
                  value={drafts[row.id] ?? row.name}
                  onChange={(event) => setDrafts({ ...drafts, [row.id]: event.target.value })}
                  className="min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink"
                  maxLength={80}
                />
              ) : (
                row.name
              ),
          },
          {
            id: "count",
            header: "Articles",
            align: "end",
            cell: (row) => formatQty(row.articles),
          },
          {
            id: "action",
            header: "Actions",
            cell: (row) =>
              canWrite ? (
                <span className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => void rename(row, drafts[row.id] ?? row.name)}
                    className="min-h-11 rounded-md px-3 text-sm text-ink hover:bg-hover"
                  >
                    Enregistrer
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(row)}
                    className="min-h-11 rounded-md px-3 text-sm text-oxide hover:bg-hover"
                  >
                    Supprimer
                  </button>
                </span>
              ) : null,
          },
        ]}
        rows={categories}
        rowKey={(row) => row.id}
        emptyIcon={Tags}
        emptyTitle="Aucune catégorie"
        emptyDescription="Le référentiel n'a pas encore de famille d'articles."
      />
    </div>
  );
}
