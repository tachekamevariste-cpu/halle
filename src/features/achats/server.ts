import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  cancelIssue,
  confirmIssue,
  isStatus,
  nextStatus,
  quantityIssue,
  receiveIssue,
  type OrderStatus,
} from "@/features/achats/rules";
import type { PurchaseContext, PurchaseLine, PurchaseOrder, PurchaseResult, ReceiptRow } from "@/features/achats/types";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

const BUY = "Votre rôle ne permet pas de passer une commande.";
const RECEIVE = "Votre rôle ne permet pas de réceptionner.";

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function whenOf(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

class Refusal extends Error {}

async function loadOrders(sql: Sql): Promise<PurchaseOrder[]> {
  const headers = await sql<{
    id: string;
    number: string;
    supplier: string;
    status: string;
    created_at: string | Date;
  }>`
    select c.id, c.number, f.name as supplier, c.status, c.created_at
    from commandes_achat c
    join fournisseurs f on f.id = c.fournisseur_id
    order by c.created_at desc
    limit 100
  `;
  const lines = await sql<{
    id: string;
    commande_id: string;
    article_id: string;
    article: string;
    qty_ordered: string;
    qty_received: string;
  }>`
    select l.id, l.commande_id, l.article_id, a.reference || ' — ' || a.name as article,
           l.qty_ordered::text, l.qty_received::text
    from lignes_achat l
    join articles a on a.id = l.article_id
  `;
  return headers.flatMap((header) => {
    if (!isStatus(header.status)) return [];
    const own: PurchaseLine[] = lines
      .filter((line) => line.commande_id === header.id)
      .map((line) => ({
        id: line.id,
        articleId: line.article_id,
        article: line.article,
        ordered: asNumber(line.qty_ordered),
        received: asNumber(line.qty_received),
      }));
    return [
      {
        id: header.id,
        number: header.number,
        supplier: header.supplier,
        status: header.status,
        createdAt: whenOf(header.created_at),
        lines: own,
      },
    ];
  });
}

async function loadReceipts(sql: Sql): Promise<ReceiptRow[]> {
  const rows = await sql<{
    id: string;
    created_at: string | Date;
    number: string;
    article: string;
    location: string;
    qty: string;
  }>`
    select r.id, r.created_at, c.number, a.reference || ' — ' || a.name as article,
           e.name as location, r.qty::text
    from receptions r
    join lignes_achat l on l.id = r.ligne_id
    join commandes_achat c on c.id = l.commande_id
    join articles a on a.id = l.article_id
    join emplacements e on e.id = r.emplacement_id
    order by r.created_at desc
    limit 200
  `;
  return rows.map((row) => ({
    id: row.id,
    when: whenOf(row.created_at),
    number: row.number,
    article: row.article,
    location: row.location,
    qty: asNumber(row.qty),
  }));
}

async function loadContext(sql: Sql, userId: string): Promise<PurchaseContext> {
  const actor = await ensureActor(sql, userId);
  const suppliers = await sql<{ id: string; name: string }>`
    select id, name from fournisseurs where active order by name
  `;
  const articles = await sql<{ id: string; reference: string; name: string }>`
    select id, reference, name from articles where active order by reference
  `;
  const locations = await sql<{ id: string; code: string; name: string }>`
    select id, code, name from emplacements where active order by code
  `;
  return {
    canBuy: can(actor, "purchases.write"),
    canReceive: can(actor, "stock.move"),
    suppliers: suppliers.map((row) => ({ id: row.id, label: row.name })),
    articles: articles.map((row) => ({ id: row.id, label: `${row.reference} — ${row.name}` })),
    locations: locations.map((row) => ({ id: row.id, label: `${row.code} — ${row.name}` })),
    orders: await loadOrders(sql),
    receipts: await loadReceipts(sql),
  };
}

export const getPurchases = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PurchaseResult<PurchaseContext>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read") && !can(actor, "purchases.write")) {
      return { ok: false, message: "Votre rôle ne permet pas de consulter les achats." };
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const createPurchase = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<PurchaseResult<PurchaseContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const supplierId = String(body.supplierId ?? "");
    const articleId = String(body.articleId ?? "");
    const qty = Number(body.qty);
    const qtyError = quantityIssue(qty);
    if (!supplierId || !articleId) return { ok: false, message: "Choisissez un fournisseur et un article." };
    if (qtyError) return { ok: false, message: qtyError };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "purchases.write")) return { ok: false, message: BUY };

    try {
      await withTransaction(async (tx) => {
        const supplier = await tx<{ id: string }>`select id from fournisseurs where id = ${supplierId} and active`;
        if (!supplier[0]) throw new Refusal("Ce fournisseur est introuvable ou inactif.");
        const article = await tx<{ id: string }>`select id from articles where id = ${articleId} and active`;
        if (!article[0]) throw new Refusal("Cet article est introuvable ou inactif.");
        const count = await tx<{ n: number }>`select count(*)::int as n from commandes_achat`;
        const number = `A-${String((count[0]?.n ?? 0) + 1).padStart(4, "0")}`;
        const orderId = crypto.randomUUID();
        await tx`
          insert into commandes_achat (id, number, fournisseur_id, status)
          values (${orderId}, ${number}, ${supplierId}, 'brouillon')
        `;
        await tx`
          insert into lignes_achat (id, commande_id, article_id, qty_ordered)
          values (${crypto.randomUUID()}, ${orderId}, ${articleId}, ${qty})
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const addPurchaseLine = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<PurchaseResult<PurchaseContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const orderId = String(body.orderId ?? "");
    const articleId = String(body.articleId ?? "");
    const qty = Number(body.qty);
    const qtyError = quantityIssue(qty);
    if (qtyError) return { ok: false, message: qtyError };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "purchases.write")) return { ok: false, message: BUY };

    try {
      await withTransaction(async (tx) => {
        const order = await tx<{ status: string }>`select status from commandes_achat where id = ${orderId}`;
        if (!order[0] || !isStatus(order[0].status)) throw new Refusal("Cette commande est introuvable.");
        const issue = confirmIssue(order[0].status);
        if (issue && order[0].status !== "brouillon") throw new Refusal("On n'ajoute une ligne qu'à un brouillon.");
        const article = await tx<{ id: string }>`select id from articles where id = ${articleId} and active`;
        if (!article[0]) throw new Refusal("Cet article est introuvable ou inactif.");
        await tx`
          insert into lignes_achat (id, commande_id, article_id, qty_ordered)
          values (${crypto.randomUUID()}, ${orderId}, ${articleId}, ${qty})
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

async function setStatus(
  userId: string,
  orderId: string,
  next: (status: OrderStatus, received: number) => string | null,
  status: OrderStatus,
): Promise<PurchaseResult<PurchaseContext>> {
  const { getSql, withTransaction } = await import("@/lib/db");
  const sql = await getSql();
  const actor = await ensureActor(sql, userId);
  if (!can(actor, "purchases.write")) return { ok: false, message: BUY };
  try {
    await withTransaction(async (tx) => {
      const order = await tx<{ status: string }>`select status from commandes_achat where id = ${orderId}`;
      if (!order[0] || !isStatus(order[0].status)) throw new Refusal("Cette commande est introuvable.");
      const sums = await tx<{ received: string }>`
        select coalesce(sum(qty_received), 0)::text as received from lignes_achat where commande_id = ${orderId}
      `;
      const issue = next(order[0].status, asNumber(sums[0]?.received));
      if (issue) throw new Refusal(issue);
      await tx`update commandes_achat set status = ${status} where id = ${orderId}`;
    });
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, message: error.message };
    throw error;
  }
  return { ok: true, data: await loadContext(sql, userId) };
}

export const confirmPurchase = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => {
    const orderId = data && typeof data === "object" && "orderId" in data ? String(data.orderId) : "";
    return setStatus(context.userId, orderId, (status) => confirmIssue(status), "confirmee");
  });

export const cancelPurchase = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => {
    const orderId = data && typeof data === "object" && "orderId" in data ? String(data.orderId) : "";
    return setStatus(context.userId, orderId, cancelIssue, "annulee");
  });

export const receivePurchase = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<PurchaseResult<PurchaseContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const lineId = String(body.lineId ?? "");
    const locationId = String(body.locationId ?? "");
    const qty = Number(body.qty);

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.move")) return { ok: false, message: RECEIVE };
    const people = await sql<{ name: string }>`select name from "user" where id = ${context.userId}`;
    const actorName = people[0]?.name || "Inconnu";

    try {
      await withTransaction(async (tx) => {
        const rows = await tx<{
          status: string;
          number: string;
          article_id: string;
          ordered: string;
          received: string;
          active: boolean;
        }>`
          select c.status, c.number, l.article_id, l.qty_ordered::text as ordered,
                 l.qty_received::text as received, a.active
          from lignes_achat l
          join commandes_achat c on c.id = l.commande_id
          join articles a on a.id = l.article_id
          where l.id = ${lineId}
        `;
        const line = rows[0];
        if (!line || !isStatus(line.status)) throw new Refusal("Cette ligne est introuvable.");
        if (!line.active) throw new Refusal("Cet article est inactif.");
        const issue = receiveIssue(line.status, asNumber(line.ordered), asNumber(line.received), qty);
        if (issue) throw new Refusal(issue);
        const place = await tx<{ id: string }>`
          select id from emplacements where id = ${locationId} and active
        `;
        if (!place[0]) throw new Refusal("Cet emplacement est introuvable ou inactif.");

        await tx`
          insert into soldes (article_id, emplacement_id, qty)
          values (${line.article_id}, ${locationId}, ${qty})
          on conflict (article_id, emplacement_id)
          do update set qty = soldes.qty + excluded.qty
        `;
        await tx`
          insert into mouvements (
            id, kind, article_id, emplacement_id, qty, signed_qty, motif, actor_id, actor_name, document
          )
          values (
            ${crypto.randomUUID()}, 'reception', ${line.article_id}, ${locationId}, ${qty}, ${qty},
            null, ${context.userId}, ${actorName}, ${line.number}
          )
        `;
        await tx`
          insert into receptions (id, ligne_id, emplacement_id, qty)
          values (${crypto.randomUUID()}, ${lineId}, ${locationId}, ${qty})
        `;
        await tx`
          update lignes_achat set qty_received = qty_received + ${qty} where id = ${lineId}
        `;
        const orderLines = await tx<{ commande_id: string; ordered: string; received: string }>`
          select commande_id, qty_ordered::text as ordered, qty_received::text as received
          from lignes_achat
          where commande_id = (select commande_id from lignes_achat where id = ${lineId})
        `;
        const status = nextStatus(
          orderLines.map((row) => ({ ordered: asNumber(row.ordered), received: asNumber(row.received) })),
        );
        await tx`
          update commandes_achat
          set status = ${status}
          where id = ${orderLines[0]?.commande_id ?? ""}
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });
