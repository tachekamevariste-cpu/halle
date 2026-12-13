import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { GROK_PROVIDERS, signIn, signInWithPassword, signUpWithPassword } from "@/lib/auth/client";
import { registrationOpen } from "@/features/identite/server";
import { preferManualAccount } from "@/lib/auth/gate-session-marker";

function messageOf(text: string): string {
  if (/invalid email or password/i.test(text)) {
    return "Cet e-mail ou ce mot de passe n'est pas reconnu. Si le compte n'existe plus, passe par Inscription.";
  }
  return text;
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: search.mode === "inscription" || search.mode === "connexion" ? search.mode : undefined,
  }),
  component: LoginPage,
});

function LoginPage() {
  const { mode } = Route.useSearch();
  const [open, setOpen] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    registrationOpen()
      .then((result) => {
        if (!cancelled) setOpen(result.open);
      })
      .catch(() => {
        if (!cancelled) setMessage("L'ouverture des comptes est indisponible.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      if (mode === "inscription" && open === false) {
        setMessage("Un administrateur existe déjà. C'est lui qui crée les autres comptes.");
        return;
      }
      preferManualAccount();
      if (mode === "inscription") {
        await signUpWithPassword(name, email, password);
      } else {
        await signInWithPassword(email, password);
      }
      window.location.href = "/";
    } catch (error) {
      setMessage(error instanceof Error ? messageOf(error.message) : "Connexion impossible.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-lg bg-surface shadow-card">
        <div className="h-1 bg-pine" aria-hidden="true" />
        <div className="p-6">
          <img src="/logo.svg" alt="" className="mx-auto size-16" />
          <p className="mt-3 text-center font-display text-3xl text-ink">Halle</p>
          {!mode ? (
            <>
              <h1 className="mt-2 text-center text-lg text-ink">Inscription ou connexion</h1>
              <p className="mt-2 text-center text-sm text-muted">
                Choisissez comment entrer dans l'atelier.
              </p>
              <div className="mt-6 grid gap-3">
                <a href="/login?mode=inscription" className="inline-flex min-h-11 items-center justify-center rounded-md border border-line px-4 text-ink">
                  Inscription
                </a>
                <a href="/login?mode=connexion" className="inline-flex min-h-11 items-center justify-center rounded-md bg-pine px-4 text-on-pine">
                  Connexion
                </a>
              </div>
            </>
          ) : (
            <>
              <h1 className="mt-2 text-center text-lg text-ink">
                {mode === "inscription" ? "Inscription" : "Connexion"}
              </h1>
              <p className="mt-2 text-sm text-muted">
                {mode === "inscription"
                  ? open
                    ? "Ce premier compte devient administrateur de l'atelier."
                    : "Si un administrateur existe déjà, c'est lui qui crée les autres comptes."
                  : "Entrez l'e-mail et le mot de passe du compte, puis ouvrez votre page."}
              </p>
              <form onSubmit={onSubmit} className="mt-5 space-y-3">
                {mode === "inscription" ? (
                  <label className="block text-sm text-ink">
                    Nom
                    <input
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
                      autoComplete="name"
                    />
                  </label>
                ) : null}
                <label className="block text-sm text-ink">
                  E-mail
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
                    autoComplete="email"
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
                    className="mt-1 min-h-11 w-full rounded-md border border-line bg-bg px-3"
                    autoComplete={mode === "inscription" ? "new-password" : "current-password"}
                  />
                </label>
                {message ? <p className="text-sm text-oxide">{message}</p> : null}
                <button
                  type="submit"
                  disabled={pending || open === null}
                  className="min-h-11 w-full rounded-md bg-pine px-4 text-on-pine disabled:opacity-60"
                >
                  {pending ? "Patientez…" : mode === "inscription" ? "Créer le compte" : "Entrer"}
                </button>
              </form>
              {mode === "connexion" && open === false ? (
                <div className="mt-5 space-y-2 border-t border-line pt-5">
                  {GROK_PROVIDERS.map((provider) => (
                    <button
                      key={provider.providerId}
                      type="button"
                      onClick={() => void signIn(provider.providerId, { callbackURL: "/" })}
                      className="min-h-11 w-full rounded-md border border-line bg-bg px-4 text-ink"
                    >
                      Continuer avec {provider.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </main>
  );
}