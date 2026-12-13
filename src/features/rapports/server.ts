import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";
import type { KindTotal, RecentMove, Report, ReportResult, StockLine } from "@/features/rapports/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function whenOf(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

async function loadReport(sql: Sql): Promise<Report> {
  const day = await sql<{ receipts: number; deliveries: number }>`
    select
      count(*) filter (where kind = 'reception' and created_at::date = current_date)::int as receipts,
      count(*) filter (where kind = 'sortie_vente' and created_at::date = current_date)::int as deliveries
    from mouvements
  `;
  const kinds = await sql<{ kind: string; lines: number; qty: string }>`
    select kind, count(*)::int as lines, coalesce(sum(qty), 0)::text as qty
    from mouvements
    group by kind
    order by kind
  `;
  const stock = await sql<{ id: string; article: string; unit: string; available: string }>`
    select a.id, a.reference || ' — ' || a.name as article, a.unit,
           coalesce(sum(s.qty), 0)::text as available
    from articles a
    left join soldes s on s.article_id = a.id
    where a.active
    group by a.id, a.reference, a.name, a.unit
    order by a.reference
  `;
  const recent = await sql<{
    id: string;
    created_at: string | Date;
    kind: string;
    article: string;
    qty: string;
  }>`
    select m.id, m.created_at, m.kind, a.reference || ' — ' || a.name as article, m.qty::text
    from mouvements m
    join articles a on a.id = m.article_id
    order by m.created_at desc
    limit 12
  `;
  const kindRows: KindTotal[] = kinds.map((row) => ({
    kind: row.kind,
    lines: row.lines,
    qty: asNumber(row.qty),
  }));
  const stockRows: StockLine[] = stock.map((row) => ({
    id: row.id,
    article: row.article,
    unit: row.unit,
    available: asNumber(row.available),
  }));
  const recentRows: RecentMove[] = recent.map((row) => ({
    id: row.id,
    when: whenOf(row.created_at),
    kind: row.kind,
    article: row.article,
    qty: asNumber(row.qty),
  }));
  return {
    receiptsToday: day[0]?.receipts ?? 0,
    deliveriesToday: day[0]?.deliveries ?? 0,
    kinds: kindRows,
    stock: stockRows,
    recent: recentRows,
  };
}

export const getReport = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ReportResult<Report>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "reports.read") && !can(actor, "stock.read")) {
      return { ok: false, message: "Votre rôle ne permet pas de lire les rapports." };
    }
    return { ok: true, data: await loadReport(sql) };
  });
