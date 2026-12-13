import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";
import { isWay, returnIssue, returnable, type ReturnWay } from "@/features/retours/rules";
import type { ReturnContext, ReturnOrigin, ReturnResult, ReturnRow } from "@/features/retours/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

const CLIENT = "Votre rôle ne permet pas d'enregistrer un retour client.";
const SUPPLIER = "Votre rôle ne permet pas d'enregistrer un retour fournisseur.";

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function whenOf(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

class Refusal extends Error {}

async function returnedByOrigin(sql: Sql): Promise<Map<string, number>> {
  const rows = await sql<{ origine_id: string; qty: string }>`
    select origine_id, coalesce(sum(qty), 0)::text as qty
    from retours
    group by origine_id
  `;
  return new Map(rows.map((row) => [row.origine_id, asNumber(row.qty)]));
}

async function loadOrigins(sql: Sql, client: boolean, supplier: boolean): Promise<ReturnOrigin[]> {
  const already = await returnedByOrigin(sql);
  const origins: ReturnOrigin[] = [];
  if (client) {
    const rows = await sql<{
      id: string;
      number: string;
      article_id: string;
      article: string;
      emplacement_id: string;
      qty: string;
    }>`
      select d.id, c.number, l.article_id, a.reference || ' — ' || a.name as article,
             d.emplacement_id, d.qty::text
      from livraisons d
      join lignes_vente l on l.id = d.ligne_id
      join commandes_vente c on c.id = l.commande_id
      join articles a on a.id = l.article_id
      order by d.created_at desc
      limit 200
    `;
    for (const row of rows) {
      const left = returnable(asNumber(row.qty), already.get(row.id) ?? 0);
      if (left <= 0.0005) continue;
      origins.push({
        id: row.id,
        way: "client",
        label: `${row.number} — ${row.article} — retournable ${left}`,
        articleId: row.article_id,
        locationId: row.emplacement_id,
        returnable: left,
      });
    }
  }
  if (supplier) {
    const rows = await sql<{
      id: string;
      number: string;
      article_id: string;
      article: string;
      emplacement_id: string;
      qty: string;
    }>`
      select r.id, c.number, l.article_id, a.reference || ' — ' || a.name as article,
             r.emplacement_id, r.qty::text
      from receptions r
      join lignes_achat l on l.id = r.ligne_id
      join commandes_achat c on c.id = l.commande_id
      join articles a on a.id = l.article_id
      order by r.created_at desc
      limit 200
    `;
    for (const row of rows) {
      const left = returnable(asNumber(row.qty), already.get(row.id) ?? 0);
      if (left <= 0.0005) continue;
      origins.push({
        id: row.id,
        way: "fournisseur",
        label: `${row.number} — ${row.article} — retournable ${left}`,
        articleId: row.article_id,
        locationId: row.emplacement_id,
        returnable: left,
      });
    }
  }
  return origins;
}

async function loadReturns(sql: Sql): Promise<ReturnRow[]> {
  const rows = await sql<{
    id: string;
    number: string;
    created_at: string | Date;
    sens: string;
    origine_label: string;
    article: string;
    location: string;
    qty: string;
  }>`
    select r.id, r.number, r.created_at, r.sens, r.origine_label,
           a.reference || ' — ' || a.name as article, e.name as location, r.qty::text
    from retours r
    join articles a on a.id = r.article_id
    join emplacements e on e.id = r.emplacement_id
    order by r.created_at desc
    limit 200
  `;
  return rows.flatMap((row) => {
    if (!isWay(row.sens)) return [];
    return [
      {
        id: row.id,
        number: row.number,
        when: whenOf(row.created_at),
        way: row.sens,
        origin: row.origine_label,
        article: row.article,
        location: row.location,
        qty: asNumber(row.qty),
      },
    ];
  });
}

async function loadContext(sql: Sql, userId: string): Promise<ReturnContext> {
  const actor = await ensureActor(sql, userId);
  const canReturnClient = can(actor, "sales.write") || can(actor, "stock.move");
  const canReturnSupplier = can(actor, "purchases.write") || can(actor, "stock.move");
  const locations = await sql<{ id: string; code: string; name: string }>`
    select id, code, name from emplacements where active order by code
  `;
  return {
    canReturnClient,
    canReturnSupplier,
    locations: locations.map((row) => ({ id: row.id, label: `${row.code} — ${row.name}` })),
    origins: await loadOrigins(sql, canReturnClient, canReturnSupplier),
    returns: await loadReturns(sql),
  };
}

export const getReturns = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ReturnResult<ReturnContext>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read") && !can(actor, "sales.write") && !can(actor, "purchases.write")) {
      return { ok: false, message: "Votre rôle ne permet pas de consulter les retours." };
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const createReturn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<ReturnResult<ReturnContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const way = String(body.way ?? "");
    const originId = String(body.originId ?? "");
    const locationId = String(body.locationId ?? "");
    const qty = Number(body.qty);
    if (!isWay(way)) return { ok: false, message: "Choisissez le sens du retour." };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (way === "client" && !can(actor, "sales.write") && !can(actor, "stock.move")) {
      return { ok: false, message: CLIENT };
    }
    if (way === "fournisseur" && !can(actor, "purchases.write") && !can(actor, "stock.move")) {
      return { ok: false, message: SUPPLIER };
    }
    const people = await sql<{ name: string }>`select name from "user" where id = ${context.userId}`;
    const actorName = people[0]?.name || "Inconnu";

    try {
      await withTransaction(async (tx) => {
        const origin = await readOrigin(tx, way, originId);
        const place = await tx<{ id: string }>`select id from emplacements where id = ${locationId} and active`;
        if (!place[0]) throw new Refusal("Cet emplacement est introuvable ou inactif.");
        const stock = await tx<{ qty: string }>`
          select qty::text from soldes where article_id = ${origin.articleId} and emplacement_id = ${locationId}
        `;
        const issue = returnIssue(way, origin.returnable, asNumber(stock[0]?.qty), qty);
        if (issue) throw new Refusal(issue);
        if (!origin.active) throw new Refusal("Cet article est inactif.");

        if (way === "client") {
          await tx`
            insert into soldes (article_id, emplacement_id, qty)
            values (${origin.articleId}, ${locationId}, ${qty})
            on conflict (article_id, emplacement_id)
            do update set qty = soldes.qty + excluded.qty
          `;
        } else {
          const updated = await tx<{ qty: string }>`
            update soldes
            set qty = qty - ${qty}
            where article_id = ${origin.articleId}
              and emplacement_id = ${locationId}
              and qty - ${qty} >= 0
            returning qty::text
          `;
          if (updated.length === 0) throw new Refusal("Le retour fournisseur dépasse le disponible.");
        }

        const count = await tx<{ n: number }>`select count(*)::int as n from retours`;
        const number = `R-${String((count[0]?.n ?? 0) + 1).padStart(4, "0")}`;
        const kind = way === "client" ? "retour_client" : "retour_fournisseur";
        const signed = way === "client" ? qty : -qty;
        await tx`
          insert into mouvements (
            id, kind, article_id, emplacement_id, qty, signed_qty, motif, actor_id, actor_name, document
          )
          values (
            ${crypto.randomUUID()}, ${kind}, ${origin.articleId}, ${locationId}, ${qty}, ${signed},
            null, ${context.userId}, ${actorName}, ${number}
          )
        `;
        await tx`
          insert into retours (id, number, sens, origine_id, article_id, emplacement_id, qty, origine_label)
          values (
            ${crypto.randomUUID()}, ${number}, ${way}, ${originId}, ${origin.articleId},
            ${locationId}, ${qty}, ${origin.label}
          )
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

async function readOrigin(
  sql: Sql,
  way: ReturnWay,
  originId: string,
): Promise<{ articleId: string; label: string; returnable: number; active: boolean }> {
  if (way === "client") {
    const rows = await sql<{ number: string; article_id: string; qty: string; active: boolean }>`
      select c.number, l.article_id, d.qty::text, a.active
      from livraisons d
      join lignes_vente l on l.id = d.ligne_id
      join commandes_vente c on c.id = l.commande_id
      join articles a on a.id = l.article_id
      where d.id = ${originId}
    `;
    const row = rows[0];
    if (!row) throw new Refusal("Cette livraison est introuvable.");
    const sums = await sql<{ qty: string }>`
      select coalesce(sum(qty), 0)::text as qty from retours where origine_id = ${originId} and sens = 'client'
    `;
    return {
      articleId: row.article_id,
      label: row.number,
      returnable: returnable(asNumber(row.qty), asNumber(sums[0]?.qty)),
      active: row.active,
    };
  }
  const rows = await sql<{ number: string; article_id: string; qty: string; active: boolean }>`
    select c.number, l.article_id, r.qty::text, a.active
    from receptions r
    join lignes_achat l on l.id = r.ligne_id
    join commandes_achat c on c.id = l.commande_id
    join articles a on a.id = l.article_id
    where r.id = ${originId}
  `;
  const row = rows[0];
  if (!row) throw new Refusal("Cette réception est introuvable.");
  const sums = await sql<{ qty: string }>`
    select coalesce(sum(qty), 0)::text as qty from retours where origine_id = ${originId} and sens = 'fournisseur'
  `;
  return {
    articleId: row.article_id,
    label: row.number,
    returnable: returnable(asNumber(row.qty), asNumber(sums[0]?.qty)),
    active: row.active,
  };
}
