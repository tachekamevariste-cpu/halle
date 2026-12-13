import { useState, type FormEvent } from "react";
import { Warehouse } from "lucide-react";
import { DataTable } from "@/components/shell/data-table";
import { StatusBadge } from "@/components/shell/status-badge";
import { createLocation, deleteLocation, updateLocation } from "@/features/entrepots/server";
import type { Location, Warehouse as WarehouseView } from "@/features/entrepots/types";
import { formatQty } from "@/lib/format";

const field = "mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink";

export function LocationTree({
  warehouse,
  canWrite,
  onChange,
}: {
  warehouse: WarehouseView;
  canWrite: boolean;
  onChange: (warehouse: WarehouseView) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { code: string; name: string }>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function draftOf(location: Location) {
    return drafts[location.id] ?? { code: location.code, name: location.name };
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const result = await createLocation({ data: { code, name } });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setCode("");
      setName("");
      onChange(result.data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "L'emplacement n'a pas pu être créé.");
    } finally {
      setPending(false);
    }
  }

  async function save(location: Location) {
    const draft = draftOf(location);
    setMessage(null);
    const result = await updateLocation({
      data: { id: location.id, code: draft.code, name: draft.name, active: location.active },
    });
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setDrafts((current) => {
      const next = { ...current };
      delete next[location.id];
      return next;
    });
    onChange(result.data);
  }

  async function toggle(location: Location) {
    setMessage(null);
    const result = await updateLocation({
      data: {
        id: location.id,
        code: location.code,
        name: location.name,
        active: !location.active,
      },
    });
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    onChange(result.data);
  }

  async function remove(location: Location) {
    if (!window.confirm(`Supprimer l'emplacement ${location.code} ?`)) return;
    setMessage(null);
    const result = await deleteLocation({ data: { id: location.id } });
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    onChange(result.data);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-lg bg-surface p-5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted">Entrepôt</p>
            <h2 className="font-display text-2xl text-ink">{warehouse.name}</h2>
          </div>
          <StatusBadge tone="ok">Unique</StatusBadge>
        </div>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          Il n'y en a qu'un. On ne peut pas en créer un second, ni le supprimer. Les rangements sont ses emplacements.
        </p>
      </section>
      {canWrite ? (
        <form onSubmit={add} className="rounded-lg bg-surface p-5 shadow-card">
          <h2 className="font-display text-xl text-ink">Nouvel emplacement</h2>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block text-sm text-ink sm:w-40">
              Code
              <input
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className={field}
                maxLength={40}
                autoComplete="off"
              />
            </label>
            <label className="block min-w-0 flex-1 text-sm text-ink">
              Nom
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={field}
                maxLength={80}
                autoComplete="off"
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
        </form>
      ) : (
        <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
          Consultation seule. L'administrateur et le responsable stock ajoutent les emplacements.
        </p>
      )}
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      <DataTable
        caption="Emplacements"
        columns={[
          {
            id: "code",
            header: "Code",
            cell: (row) =>
              canWrite && !row.isDefault ? (
                <input
                  aria-label={`Code de ${row.name}`}
                  value={draftOf(row).code}
                  onChange={(event) =>
                    setDrafts({ ...drafts, [row.id]: { ...draftOf(row), code: event.target.value } })
                  }
                  className="min-h-11 w-full min-w-28 rounded-md border border-line bg-bg px-3 text-ink"
                  maxLength={40}
                />
              ) : (
                <span className="font-medium">{row.code}</span>
              ),
          },
          {
            id: "name",
            header: "Emplacement",
            cell: (row) =>
              canWrite ? (
                <input
                  aria-label={`Nom de ${row.code}`}
                  value={draftOf(row).name}
                  onChange={(event) =>
                    setDrafts({ ...drafts, [row.id]: { ...draftOf(row), name: event.target.value } })
                  }
                  className="min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink"
                  maxLength={80}
                />
              ) : (
                row.name
              ),
          },
          {
            id: "state",
            header: "État",
            cell: (row) => (
              <StatusBadge tone={row.active ? "ok" : "draft"}>{row.active ? "Actif" : "Inactif"}</StatusBadge>
            ),
          },
          { id: "articles", header: "Articles", align: "end", cell: (row) => formatQty(row.articles) },
          { id: "qty", header: "Quantité", align: "end", cell: (row) => formatQty(row.quantity) },
          {
            id: "actions",
            header: "Actions",
            cell: (row) =>
              canWrite ? (
                <span className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => void save(row)}
                    className="min-h-11 rounded-md px-3 text-sm text-ink hover:bg-hover"
                  >
                    Enregistrer
                  </button>
                  {row.isDefault ? null : (
                    <button
                      type="button"
                      onClick={() => void toggle(row)}
                      className="min-h-11 rounded-md px-3 text-sm text-ink hover:bg-hover"
                    >
                      {row.active ? "Désactiver" : "Réactiver"}
                    </button>
                  )}
                  {row.isDefault ? null : (
                    <button
                      type="button"
                      onClick={() => void remove(row)}
                      className="min-h-11 rounded-md px-3 text-sm text-oxide hover:bg-hover"
                    >
                      Supprimer
                    </button>
                  )}
                </span>
              ) : null,
          },
        ]}
        rows={warehouse.locations}
        rowKey={(row) => row.id}
        emptyIcon={Warehouse}
        emptyTitle="Aucun emplacement"
        emptyDescription="L'emplacement Principal est créé avec l'entrepôt."
      />
    </div>
  );
}
