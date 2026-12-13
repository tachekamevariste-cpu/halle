import { useState, type FormEvent } from "react";
import type { PartyDraft } from "@/features/tiers/types";

const field = "mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink";

export function PartyForm({
  initial,
  submitLabel,
  pendingLabel,
  onSubmit,
}: {
  initial: PartyDraft;
  submitLabel: string;
  pendingLabel: string;
  onSubmit: (draft: PartyDraft) => Promise<string | null>;
}) {
  const [draft, setDraft] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onForm(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const error = await onSubmit(draft);
      if (error) setMessage(error);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La fiche n'a pas pu être enregistrée.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onForm} className="rounded-lg bg-surface p-5 shadow-card">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-ink sm:col-span-2">
          Nom
          <input
            required
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            className={field}
            maxLength={120}
            autoComplete="off"
          />
        </label>
        <label className="block text-sm text-ink">
          E-mail
          <input
            type="email"
            value={draft.email}
            onChange={(event) => setDraft({ ...draft, email: event.target.value })}
            className={field}
            maxLength={200}
            autoComplete="off"
          />
        </label>
        <label className="block text-sm text-ink">
          Téléphone
          <input
            value={draft.phone}
            onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
            className={field}
            maxLength={40}
            autoComplete="off"
          />
        </label>
        <label className="block text-sm text-ink sm:col-span-2">
          Ville
          <input
            value={draft.city}
            onChange={(event) => setDraft({ ...draft, city: event.target.value })}
            className={field}
            maxLength={80}
            autoComplete="off"
          />
        </label>
      </div>
      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={draft.active}
          onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
          className="size-4"
        />
        Fiche active. Une fiche inactive ne sera plus proposée sur un nouveau document.
      </label>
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
