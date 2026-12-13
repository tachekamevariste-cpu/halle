import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";
import { movementSchema } from "@/features/stock/schema";
import {
  freeMovementIssue,
  isAdjustment,
  isKind,
  motifIssue,
  quantityIssue,
  signedDelta,
  transferIssue,
  type MovementKind,
} from "@/features/stock/rules";
import type { BalanceRow, MovementRow, StockContext, StockResult } from "@/features/stock/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

const READ = "Votre rôle ne permet pas de consulter le stock.";
const MOVE = "Votre rôle ne permet pas d'enregistrer ce mouvement.";

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

class Refusal extends Error {}

async function applyDelta(
  sql: Sql,
  articleId: string,
  locationId: string,
  delta: number,
): Promise<void> {
  if (delta >= 0) {
    const rows = await sql<{ qty: string }>`
      insert into soldes (article_id, emplacement_id, qty)
      values (${articleId}, ${locationId}, ${delta})
      on conflict (article_id, emplacement_id)
      do update set qty = soldes.qty + excluded.qty
      returning qty::text
    `;
    if (rows.length === 0) throw new Refusal("La sortie dépasse le disponible.");
    return;
  }
  const rows = await sql<{ qty: string }>`
    update soldes
    set qty = qty + ${delta}
    where article_id = ${articleId}
      and emplacement_id = ${locationId}
      and qty + ${delta} >= 0
    returning qty::text
  `;
  if (rows.length === 0) throw new Refusal("La sortie dépasse le disponible.");
}

async function writeLine(
  sql: Sql,
  input: {
    kind: MovementKind;
    articleId: string;
    locationId: string;
    qty: number;
    delta: number;
    motif: string | null;
    actorId: string;
    actorName: string;
  },
): Promise<void> {
  await applyDelta(sql, input.articleId, input.locationId, input.delta);
  await sql`
    insert into mouvements (
      id, kind, article_id, emplacement_id, qty, signed_qty, motif, actor_id, actor_name
    )
    values (
      ${crypto.randomUUID()},
      ${input.kind},
      ${input.articleId},
      ${input.locationId},
      ${input.qty},
      ${input.delta},
      ${input.motif},
      ${input.actorId},
      ${input.actorName}
    )
  `;
}

export const getStockContext = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<StockResult<StockContext>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return { ok: false, message: READ };
    const articles = await sql<{ id: string; reference: string; name: string }>`
      select id, reference, name from articles where active order by reference
    `;
    const locations = await sql<{ id: string; code: string; name: string }>`
      select id, code, name from emplacements where active order by code
    `;
    return {
      ok: true,
      data: {
        canMove: can(actor, "stock.move"),
        canAdjust: can(actor, "stock.adjust"),
        articles: articles.map((row) => ({ id: row.id, label: `${row.reference} — ${row.name}` })),
        locations: locations.map((row) => ({ id: row.id, label: `${row.code} — ${row.name}` })),
      },
    };
  });

export const listBalances = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<StockResult<BalanceRow[]>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return { ok: false, message: READ };
    const rows = await sql<{
      article_id: string;
      emplacement_id: string;
      reference: string;
      name: string;
      location: string;
      qty: string;
    }>`
      select s.article_id, s.emplacement_id, a.reference, a.name, e.name as location, s.qty::text
      from soldes s
      join articles a on a.id = s.article_id
      join emplacements e on e.id = s.emplacement_id
      where s.qty <> 0
      order by a.reference, e.code
    `;
    return {
      ok: true,
      data: rows.map((row) => {
        const onHand = asNumber(row.qty);
        return {
          id: `${row.article_id}:${row.emplacement_id}`,
          reference: row.reference,
          name: row.name,
          location: row.location,
          onHand,
          reserved: 0,
          available: onHand,
        };
      }),
    };
  });

async function loadMovements(sql: Sql): Promise<MovementRow[]> {
  const rows = await sql<{
    id: string;
    kind: string;
    article: string;
    location: string;
    qty: string;
    signed_qty: string;
    motif: string | null;
    actor_name: string;
    created_at: string | Date;
  }>`
    select m.id, m.kind, a.reference || ' — ' || a.name as article, e.name as location,
           m.qty::text, m.signed_qty::text, m.motif, m.actor_name, m.created_at
    from mouvements m
    join articles a on a.id = m.article_id
    join emplacements e on e.id = m.emplacement_id
    order by m.created_at desc
    limit 200
  `;
  return rows.flatMap((row) => {
    if (!isKind(row.kind)) return [];
    const when = row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at);
    return [
      {
        id: row.id,
        when,
        kind: row.kind,
        article: row.article,
        location: row.location,
        qty: asNumber(row.qty),
        signedQty: asNumber(row.signed_qty),
        actor: row.actor_name,
        motif: row.motif,
      },
    ];
  });
}

export const listMovements = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<StockResult<MovementRow[]>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return { ok: false, message: READ };
    return { ok: true, data: await loadMovements(sql) };
  });

export const recordMovement = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<StockResult<MovementRow[]>> => {
    const parsed = movementSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const draft = parsed.data;
    const qtyError = quantityIssue(draft.qty);
    if (qtyError) return { ok: false, message: qtyError };
    const motif = draft.motif?.trim() ?? "";
    const motifError = motifIssue(draft.kind, motif);
    if (motifError) return { ok: false, message: motifError };
    const documentError = freeMovementIssue(draft.kind);
    if (documentError) return { ok: false, message: documentError };
    if (draft.kind === "transfert") {
      const placeError = transferIssue(draft.locationId, draft.destinationId ?? "");
      if (placeError) return { ok: false, message: placeError };
    }

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    const allowed = isAdjustment(draft.kind) ? can(actor, "stock.adjust") : can(actor, "stock.move");
    if (!allowed) return { ok: false, message: MOVE };

    const people = await sql<{ name: string }>`select name from "user" where id = ${context.userId}`;
    const actorName = people[0]?.name || "Inconnu";

    try {
      await withTransaction(async (tx) => {
        const article = await tx<{ active: boolean }>`
          select active from articles where id = ${draft.articleId}
        `;
        if (!article[0]?.active) throw new Refusal("Cet article est inactif.");
        const places = await tx<{ id: string; active: boolean }>`
          select id, active from emplacements
          where id = ${draft.locationId} or id = ${draft.destinationId ?? draft.locationId}
        `;
        const from = places.find((row) => row.id === draft.locationId);
        if (!from?.active) throw new Refusal("Cet emplacement est introuvable ou inactif.");
        if (draft.kind === "transfert") {
          const to = places.find((row) => row.id === draft.destinationId);
          if (!to?.active) throw new Refusal("L'emplacement d'arrivée est introuvable ou inactif.");
        }

        const amount = Math.abs(draft.qty);
        if (draft.kind === "transfert") {
          await writeLine(tx, {
            kind: "transfert",
            articleId: draft.articleId,
            locationId: draft.locationId,
            qty: amount,
            delta: -amount,
            motif: motif || null,
            actorId: context.userId,
            actorName,
          });
          await writeLine(tx, {
            kind: "transfert",
            articleId: draft.articleId,
            locationId: draft.destinationId ?? "",
            qty: amount,
            delta: amount,
            motif: motif || null,
            actorId: context.userId,
            actorName,
          });
          return;
        }
        await writeLine(tx, {
          kind: draft.kind,
          articleId: draft.articleId,
          locationId: draft.locationId,
          qty: amount,
          delta: signedDelta(draft.kind, amount),
          motif: motif || null,
          actorId: context.userId,
          actorName,
        });
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }

    const listed = await loadMovements(sql);
    return { ok: true, data: listed };
  });

