import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";
import {
  cancelIssue,
  confirmIssue,
  deliverIssue,
  isStatus,
  nextStatus,
  quantityIssue,
  type OrderStatus,
} from "@/features/ventes/rules";
import type { SaleContext, SaleLine, SaleOrder, SaleResult, DeliveryRow } from "@/features/ventes/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

const SELL = "Votre rôle ne permet pas de passer une vente.";
const DELIVER = "Votre rôle ne permet pas de livrer.";

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function whenOf(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

class Refusal extends Error {}

async function loadOrders(sql: Sql): Promise<SaleOrder[]> {
  const headers = await sql<{
    id: string;
    number: string;
    customer: string;
    status: string;
    created_at: string | Date;
  }>`
    select c.id, c.number, f.name as customer, c.status, c.created_at
    from commandes_vente c
    join clients f on f.id = c.client_id
    order by c.created_at desc
    limit 100
  `;
  const lines = await sql<{
    id: string;
    commande_id: string;
    article_id: string;
    article: string;
    qty_ordered: string;
    qty_shipped: string;
  }>`
    select l.id, l.commande_id, l.article_id, a.reference || ' — ' || a.name as article,
           l.qty_ordered::text, l.qty_shipped::text
    from lignes_vente l
    join articles a on a.id = l.article_id
  `;
  return headers.flatMap((header) => {
    if (!isStatus(header.status)) return [];
    const own: SaleLine[] = lines
      .filter((line) => line.commande_id === header.id)
      .map((line) => ({
        id: line.id,
        articleId: line.article_id,
        article: line.article,
        ordered: asNumber(line.qty_ordered),
        shipped: asNumber(line.qty_shipped),
      }));
    return [
      {
        id: header.id,
        number: header.number,
        customer: header.customer,
        status: header.status,
        createdAt: whenOf(header.created_at),
        lines: own,
      },
    ];
  });
}

async function loadDeliveries(sql: Sql): Promise<DeliveryRow[]> {
  const rows = await sql<{
    id: string;
    created_at: string | Date;
    number: string;
    article: string;
    location: string;
    qty: string;
  }>`
    select d.id, d.created_at, c.number, a.reference || ' — ' || a.name as article,
           e.name as location, d.qty::text
    from livraisons d
    join lignes_vente l on l.id = d.ligne_id
    join commandes_vente c on c.id = l.commande_id
    join articles a on a.id = l.article_id
    join emplacements e on e.id = d.emplacement_id
    order by d.created_at desc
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

async function loadContext(sql: Sql, userId: string): Promise<SaleContext> {
  const actor = await ensureActor(sql, userId);
  const customers = await sql<{ id: string; name: string }>`
    select id, name from clients where active order by name
  `;
  const articles = await sql<{ id: string; reference: string; name: string }>`
    select id, reference, name from articles where active order by reference
  `;
  const locations = await sql<{ id: string; code: string; name: string }>`
    select id, code, name from emplacements where active order by code
  `;
  return {
    canSell: can(actor, "sales.write"),
    canDeliver: can(actor, "stock.move"),
    customers: customers.map((row) => ({ id: row.id, label: row.name })),
    articles: articles.map((row) => ({ id: row.id, label: `${row.reference} — ${row.name}` })),
    locations: locations.map((row) => ({ id: row.id, label: `${row.code} — ${row.name}` })),
    orders: await loadOrders(sql),
    deliveries: await loadDeliveries(sql),
  };
}

export const getSales = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SaleResult<SaleContext>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read") && !can(actor, "sales.write")) {
      return { ok: false, message: "Votre rôle ne permet pas de consulter les ventes." };
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const createSale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<SaleResult<SaleContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const customerId = String(body.customerId ?? "");
    const articleId = String(body.articleId ?? "");
    const qty = Number(body.qty);
    const qtyError = quantityIssue(qty);
    if (!customerId || !articleId) return { ok: false, message: "Choisissez un client et un article." };
    if (qtyError) return { ok: false, message: qtyError };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "sales.write")) return { ok: false, message: SELL };

    try {
      await withTransaction(async (tx) => {
        const customer = await tx<{ id: string }>`select id from clients where id = ${customerId} and active`;
        if (!customer[0]) throw new Refusal("Ce client est introuvable ou inactif.");
        const article = await tx<{ id: string }>`select id from articles where id = ${articleId} and active`;
        if (!article[0]) throw new Refusal("Cet article est introuvable ou inactif.");
        const count = await tx<{ n: number }>`select count(*)::int as n from commandes_vente`;
        const number = `V-${String((count[0]?.n ?? 0) + 1).padStart(4, "0")}`;
        const orderId = crypto.randomUUID();
        await tx`
          insert into commandes_vente (id, number, client_id, status)
          values (${orderId}, ${number}, ${customerId}, 'brouillon')
        `;
        await tx`
          insert into lignes_vente (id, commande_id, article_id, qty_ordered)
          values (${crypto.randomUUID()}, ${orderId}, ${articleId}, ${qty})
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const addSaleLine = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<SaleResult<SaleContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const orderId = String(body.orderId ?? "");
    const articleId = String(body.articleId ?? "");
    const qty = Number(body.qty);
    const qtyError = quantityIssue(qty);
    if (qtyError) return { ok: false, message: qtyError };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "sales.write")) return { ok: false, message: SELL };

    try {
      await withTransaction(async (tx) => {
        const order = await tx<{ status: string }>`select status from commandes_vente where id = ${orderId}`;
        if (!order[0] || order[0].status !== "brouillon") {
          throw new Refusal("On n'ajoute une ligne qu'à un brouillon.");
        }
        const article = await tx<{ id: string }>`select id from articles where id = ${articleId} and active`;
        if (!article[0]) throw new Refusal("Cet article est introuvable ou inactif.");
        await tx`
          insert into lignes_vente (id, commande_id, article_id, qty_ordered)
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
  next: (status: OrderStatus, shipped: number) => string | null,
  status: OrderStatus,
): Promise<SaleResult<SaleContext>> {
  const { getSql, withTransaction } = await import("@/lib/db");
  const sql = await getSql();
  const actor = await ensureActor(sql, userId);
  if (!can(actor, "sales.write")) return { ok: false, message: SELL };
  try {
    await withTransaction(async (tx) => {
      const order = await tx<{ status: string }>`select status from commandes_vente where id = ${orderId}`;
      if (!order[0] || !isStatus(order[0].status)) throw new Refusal("Cette commande est introuvable.");
      const sums = await tx<{ shipped: string }>`
        select coalesce(sum(qty_shipped), 0)::text as shipped from lignes_vente where commande_id = ${orderId}
      `;
      const issue = next(order[0].status, asNumber(sums[0]?.shipped));
      if (issue) throw new Refusal(issue);
      await tx`update commandes_vente set status = ${status} where id = ${orderId}`;
    });
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, message: error.message };
    throw error;
  }
  return { ok: true, data: await loadContext(sql, userId) };
}

export const confirmSale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => {
    const orderId = data && typeof data === "object" && "orderId" in data ? String(data.orderId) : "";
    return setStatus(context.userId, orderId, (status) => confirmIssue(status), "confirmee");
  });

export const cancelSale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => {
    const orderId = data && typeof data === "object" && "orderId" in data ? String(data.orderId) : "";
    return setStatus(context.userId, orderId, cancelIssue, "annulee");
  });

export const deliverSale = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<SaleResult<SaleContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const lineId = String(body.lineId ?? "");
    const locationId = String(body.locationId ?? "");
    const qty = Number(body.qty);

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.move")) return { ok: false, message: DELIVER };
    const people = await sql<{ name: string }>`select name from "user" where id = ${context.userId}`;
    const actorName = people[0]?.name || "Inconnu";

    try {
      await withTransaction(async (tx) => {
        const rows = await tx<{
          status: string;
          number: string;
          article_id: string;
          ordered: string;
          shipped: string;
          active: boolean;
        }>`
          select c.status, c.number, l.article_id, l.qty_ordered::text as ordered,
                 l.qty_shipped::text as shipped, a.active
          from lignes_vente l
          join commandes_vente c on c.id = l.commande_id
          join articles a on a.id = l.article_id
          where l.id = ${lineId}
        `;
        const line = rows[0];
        if (!line || !isStatus(line.status)) throw new Refusal("Cette ligne est introuvable.");
        if (!line.active) throw new Refusal("Cet article est inactif.");
        const place = await tx<{ id: string }>`
          select id from emplacements where id = ${locationId} and active
        `;
        if (!place[0]) throw new Refusal("Cet emplacement est introuvable ou inactif.");
        const stock = await tx<{ qty: string }>`
          select qty::text from soldes where article_id = ${line.article_id} and emplacement_id = ${locationId}
        `;
        const available = asNumber(stock[0]?.qty);
        const issue = deliverIssue(line.status, asNumber(line.ordered), asNumber(line.shipped), available, qty);
        if (issue) throw new Refusal(issue);

        const updated = await tx<{ qty: string }>`
          update soldes
          set qty = qty - ${qty}
          where article_id = ${line.article_id}
            and emplacement_id = ${locationId}
            and qty - ${qty} >= 0
          returning qty::text
        `;
        if (updated.length === 0) throw new Refusal("La livraison dépasse le disponible.");
        await tx`
          insert into mouvements (
            id, kind, article_id, emplacement_id, qty, signed_qty, motif, actor_id, actor_name, document
          )
          values (
            ${crypto.randomUUID()}, 'sortie_vente', ${line.article_id}, ${locationId}, ${qty}, ${-qty},
            null, ${context.userId}, ${actorName}, ${line.number}
          )
        `;
        await tx`
          insert into livraisons (id, ligne_id, emplacement_id, qty)
          values (${crypto.randomUUID()}, ${lineId}, ${locationId}, ${qty})
        `;
        await tx`update lignes_vente set qty_shipped = qty_shipped + ${qty} where id = ${lineId}`;
        const orderLines = await tx<{ commande_id: string; ordered: string; shipped: string }>`
          select commande_id, qty_ordered::text as ordered, qty_shipped::text as shipped
          from lignes_vente
          where commande_id = (select commande_id from lignes_vente where id = ${lineId})
        `;
        const status = nextStatus(
          orderLines.map((row) => ({ ordered: asNumber(row.ordered), shipped: asNumber(row.shipped) })),
        );
        await tx`
          update commandes_vente set status = ${status} where id = ${orderLines[0]?.commande_id ?? ""}
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });
