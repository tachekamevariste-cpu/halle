export function Stat({
  label,
  value,
  hint,
  tone = "ink",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "ink" | "oxide";
}) {
  return (
    <article className="rounded-lg bg-surface p-4 shadow-card">
      <p className="text-sm text-muted">{label}</p>
      <p
        className={`mt-2 font-display text-3xl tabular-nums ${tone === "oxide" ? "text-oxide" : "text-ink"}`}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </article>
  );
}
