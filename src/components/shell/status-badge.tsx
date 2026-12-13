import type { ReactNode } from "react";

const tones = {
  ok: "bg-sky-soft text-sky",
  wait: "bg-hover text-ink",
  alert: "bg-oxide-soft text-oxide",
  draft: "bg-bg text-muted",
} as const;

export type StatusTone = keyof typeof tones;

export function StatusBadge({
  tone,
  children,
}: {
  tone: StatusTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-sm px-2 py-0.5 text-sm font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
