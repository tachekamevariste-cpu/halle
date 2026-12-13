import { useState, type FormEvent } from "react";
import { ROLE_LABELS, can } from "@/features/identite/permissions";
import { createMember } from "@/features/identite/server";
import { ROLE_KEYS, type Member, type RoleKey } from "@/features/identite/types";

export function UserForm({
  actor,
  onCreated,
}: {
  actor: RoleKey | null;
  onCreated: (members: Member[]) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RoleKey>("magasinier");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const choices = ROLE_KEYS.filter(
    (item) => item !== "administrateur" || can(actor, "users.assign_admin"),
  );

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const result = await createMember({ data: { name, email, password, role } });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setName("");
      setEmail("");
      setPassword("");
      setRole("magasinier");
      onCreated(result.members);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Le compte n'a pas pu être créé.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-lg bg-surface p-5 shadow-card">
      <h2 className="font-display text-xl text-ink">Nouveau compte</h2>
      <p className="mt-1 text-sm text-muted">
        Le mot de passe est enregistré pour une connexion par e-mail. Il n'est plus affiché ensuite.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-ink">
          Nom
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink"
            autoComplete="off"
          />
        </label>
        <label className="block text-sm text-ink">
          E-mail
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink"
            autoComplete="off"
          />
        </label>
        <label className="block text-sm text-ink">
          Mot de passe
          <input
            required
            type="password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink"
            autoComplete="new-password"
          />
        </label>
        <label className="block text-sm text-ink">
          Rôle
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as RoleKey)}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-ink"
          >
            {choices.map((item) => (
              <option key={item} value={item}>
                {ROLE_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {message ? <p className="mt-3 text-sm text-oxide">{message}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 min-h-11 rounded-md bg-pine px-4 text-on-pine disabled:opacity-60"
      >
        {pending ? "Création…" : "Créer le compte"}
      </button>
    </form>
  );
}
