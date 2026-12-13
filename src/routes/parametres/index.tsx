import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { StatusBadge } from "@/components/shell/status-badge";
import { formatMoney } from "@/lib/money";

export const Route = createFileRoute("/parametres/")({
  component: SettingsPage,
});

const RULES = [
  "Il n'existe qu'un entrepôt. Il ne se crée pas et ne se supprime pas.",
  "Le stock d'un article à un emplacement est le solde de ses mouvements.",
  "Un mouvement validé ne se modifie pas et ne se supprime pas.",
  "Une sortie qui ferait passer le disponible sous zéro est refusée.",
  "Un brouillon d'achat, de vente ou d'inventaire ne change pas le stock.",
  "La production consomme la matière. Le support fini entre par un autre mouvement.",
];

function SettingsPage() {
  return (
    <Page
      title="Réglages"
      lede="Halle sert à tout atelier d'impression du même métier. Le nom de l'entreprise n'est pas inscrit dans l'outil."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl text-ink">Entrepôt</h2>
            <StatusBadge tone="ok">Unique</StatusBadge>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
              <dt className="text-muted">Métier</dt>
              <dd className="max-w-xs text-right font-medium text-ink">Conception, impression, textile, DTF, finition</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
              <dt className="text-muted">Emplacement de départ</dt>
              <dd className="font-medium text-ink">Principal</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <dt className="text-muted">Format monétaire</dt>
              <dd className="font-medium text-ink tabular-nums">{formatMoney(12.5)}</dd>
            </div>
          </dl>
        </section>
        <section className="rounded-lg bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl text-ink">Règles de stock</h2>
            <StatusBadge tone="draft">Figées</StatusBadge>
          </div>
          <ul className="mt-4 space-y-3">
            {RULES.map((rule) => (
              <li key={rule} className="border-b border-line pb-3 text-sm text-ink last:border-b-0 last:pb-0">
                {rule}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
