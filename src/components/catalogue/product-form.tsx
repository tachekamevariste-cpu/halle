import { useState, type FormEvent } from "react";
import { UNIT_IDS, UNIT_LABELS, type ArticleDraft, type Category, type UnitId } from "@/features/catalogue/types";

const field = "mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink";

export function ProductForm({
  categories,
  initial,
  submitLabel,
  pendingLabel,
  onSubmit,
}: {
  categories: Category[];
  initial: ArticleDraft;
  submitLabel: string;
  pendingLabel: string;
  onSubmit: (draft: ArticleDraft) => Promise<string | null>;
}) {
  const [draft, setDraft] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onForm(event: FormEvent) {
    event.preventDefault();
    if (!Number.isFinite(draft.threshold)) {
      setMessage("Le seuil doit être un nombre.");
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const error = await onSubmit(draft);
      if (error) setMessage(error);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "L'article n'a pas pu être enregistré.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onForm} className="rounded-lg bg-surface p-5 shadow-card">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-ink">
          Référence
          <input
            required
            value={draft.reference}
            onChange={(event) => setDraft({ ...draft, reference: event.target.value })}
            className={field}
            autoComplete="off"
            maxLength={40}
          />
        </label>
        <label className="block text-sm text-ink">
          Désignation
          <input
            required
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            className={field}
            autoComplete="off"
            maxLength={120}
          />
        </label>
        <label className="block text-sm text-ink">
          Unité
          <select
            value={draft.unit}
            onChange={(event) => setDraft({ ...draft, unit: event.target.value as UnitId })}
            className={field}
          >
            {UNIT_IDS.map((unit) => (
              <option key={unit} value={unit}>
                {UNIT_LABELS[unit]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-ink">
          Seuil d'alerte
          <input
            required
            type="number"
            min={0}
            step="0.001"
            value={draft.threshold}
            onChange={(event) => setDraft({ ...draft, threshold: event.target.valueAsNumber })}
            className={field}
          />
        </label>
        <label className="block text-sm text-ink sm:col-span-2">
          Catégorie
          <select
            value={draft.categoryId ?? ""}
            onChange={(event) => setDraft({ ...draft, categoryId: event.target.value || null })}
            className={field}
          >
            <option value="">Sans catégorie</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={draft.active}
          onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
          className="size-4"
        />
        Article actif. Un article inactif n'acceptera plus de nouveau document.
      </label>
      <p className="mt-3 text-sm text-muted">Le stock ne se saisit pas ici. Il viendra des mouvements.</p>
      {message ? <p className="mt-3 text-sm text-oxide">{message}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60"
      >
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
