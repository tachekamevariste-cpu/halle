import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { isAlert, shortage } from "@/features/alertes/rules";
import type { AlertResult, AlertRow } from "@/features/alertes/types";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function loadAlerts(sql: Sql): Promise<AlertRow[]> {
  const rows = await sql<{
    id: string;
    article: string;
    unit: string;
    threshold: string;
    available: string;
  }>`
    select a.id,
           a.reference || ' — ' || a.name as article,
           a.unit,
           a.threshold::text,
           coalesce(sum(s.qty), 0)::text as available
    from articles a
    left join soldes s on s.article_id = a.id
    where a.active
    group by a.id, a.reference, a.name, a.unit, a.threshold
    order by a.reference
  `;
  return rows
    .map((row) => {
      const threshold = asNumber(row.threshold);
      const available = asNumber(row.available);
      return {
        id: row.id,
        article: row.article,
        unit: row.unit,
        available,
        threshold,
        shortage: shortage(threshold, available),
      };
    })
    .filter((row) => isAlert(row.threshold, row.available))
    .sort((left, right) => right.shortage - left.shortage);
}

export const getAlerts = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<AlertResult<AlertRow[]>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) {
      return { ok: false, message: "Votre rôle ne permet pas de consulter les alertes." };
    }
    return { ok: true, data: await loadAlerts(sql) };
  });
