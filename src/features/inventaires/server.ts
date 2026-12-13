import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";
import {
  adjustmentOf,
  countIssue,
  gap,
  motifIssue,
  staleIssue,
  type InventoryStatus,
} from "@/features/inventaires/rules";
import type { Inventory, InventoryContext, InventoryLine, InventoryResult } from "@/features/inventaires/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

const COUNT = "Votre rôle ne permet pas de compter.";
const VALIDATE = "Votre rôle ne permet pas de valider un inventaire.";

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function whenOf(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function isStatus(value: string): value is InventoryStatus {
  return value === "brouillon" || value === "valide";
}

class Refusal extends Error {}

async function loadInventories(sql: Sql): Promise<Inventory[]> {
  const headers = await sql<{
    id: string;
    number: string;
    location: string;
    emplacement_id: string;
    status: string;
    motif: string;
    created_at: string | Date;
  }>`
    select i.id, i.number, e.name as location, i.emplacement_id, i.status, i.motif, i.created_at
    from inventaires i
    join emplacements e on e.id = i.emplacement_id
    order by i.created_at desc
    limit 50
  `;
  const lines = await sql<{
    id: string;
    inventaire_id: string;
    article_id: string;
    article: string;
    qty_theorique: string;
    qty_comptee: string | null;
  }>`
    select l.id, l.inventaire_id, l.article_id, a.reference || ' — ' || a.name as article,
           l.qty_theorique::text, l.qty_comptee::text
    from lignes_inventaire l
    join articles a on a.id = l.article_id
  `;
  return headers.flatMap((header) => {
    if (!isStatus(header.status)) return [];
    const own: InventoryLine[] = lines
      .filter((line) => line.inventaire_id === header.id)
      .map((line) => ({
        id: line.id,
        articleId: line.article_id,
        article: line.article,
        theoretical: asNumber(line.qty_theorique),
        counted: line.qty_comptee === null ? null : asNumber(line.qty_comptee),
      }));
    return [
      {
        id: header.id,
        number: header.number,
        location: header.location,
        locationId: header.emplacement_id,
        status: header.status,
        motif: header.motif,
        createdAt: whenOf(header.created_at),
        lines: own,
      },
    ];
  });
}

async function loadContext(sql: Sql, userId: string): Promise<InventoryContext> {
  const actor = await ensureActor(sql, userId);
  const locations = await sql<{ id: string; code: string; name: string }>`
    select id, code, name from emplacements where active order by code
  `;
  const articles = await sql<{ id: string; reference: string; name: string }>`
    select id, reference, name from articles where active order by reference
  `;
  return {
    canCount: can(actor, "stock.move") || can(actor, "stock.adjust"),
    canValidate: can(actor, "stock.adjust"),
    locations: locations.map((row) => ({ id: row.id, label: `${row.code} — ${row.name}` })),
    articles: articles.map((row) => ({ id: row.id, label: `${row.reference} — ${row.name}` })),
    inventories: await loadInventories(sql),
  };
}

export const getInventories = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<InventoryResult<InventoryContext>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read") && !can(actor, "stock.adjust")) {
      return { ok: false, message: "Votre rôle ne permet pas de consulter les inventaires." };
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const openInventory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<InventoryResult<InventoryContext>> => {
    const locationId = data && typeof data === "object" && "locationId" in data ? String(data.locationId) : "";
    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.move") && !can(actor, "stock.adjust")) return { ok: false, message: COUNT };

    try {
      await withTransaction(async (tx) => {
        const place = await tx<{ id: string }>`select id from emplacements where id = ${locationId} and active`;
        if (!place[0]) throw new Refusal("Cet emplacement est introuvable ou inactif.");
        const open = await tx<{ id: string }>`
          select id from inventaires where emplacement_id = ${locationId} and status = 'brouillon'
        `;
        if (open[0]) throw new Refusal("Un comptage est déjà ouvert sur cet emplacement.");
        const count = await tx<{ n: number }>`select count(*)::int as n from inventaires`;
        const number = `I-${String((count[0]?.n ?? 0) + 1).padStart(4, "0")}`;
        const inventoryId = crypto.randomUUID();
        await tx`
          insert into inventaires (id, number, emplacement_id, status)
          values (${inventoryId}, ${number}, ${locationId}, 'brouillon')
        `;
        const balances = await tx<{ article_id: string; qty: string }>`
          select article_id, qty::text from soldes where emplacement_id = ${locationId} and qty <> 0
        `;
        for (const balance of balances) {
          await tx`
            insert into lignes_inventaire (id, inventaire_id, article_id, qty_theorique, qty_comptee)
            values (${crypto.randomUUID()}, ${inventoryId}, ${balance.article_id}, ${asNumber(balance.qty)}, null)
          `;
        }
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const setCount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<InventoryResult<InventoryContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const lineId = String(body.lineId ?? "");
    const counted = Number(body.counted);
    const issue = countIssue(counted);
    if (issue) return { ok: false, message: issue };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.move") && !can(actor, "stock.adjust")) return { ok: false, message: COUNT };

    try {
      await withTransaction(async (tx) => {
        const rows = await tx<{ status: string }>`
          select i.status
          from lignes_inventaire l
          join inventaires i on i.id = l.inventaire_id
          where l.id = ${lineId}
        `;
        if (!rows[0]) throw new Refusal("Cette ligne est introuvable.");
        if (rows[0].status !== "brouillon") throw new Refusal("Un inventaire validé ne se modifie plus.");
        await tx`update lignes_inventaire set qty_comptee = ${counted} where id = ${lineId}`;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const addInventoryLine = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<InventoryResult<InventoryContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const inventoryId = String(body.inventoryId ?? "");
    const articleId = String(body.articleId ?? "");
    const counted = Number(body.counted);
    const issue = countIssue(counted);
    if (issue) return { ok: false, message: issue };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.move") && !can(actor, "stock.adjust")) return { ok: false, message: COUNT };

    try {
      await withTransaction(async (tx) => {
        const inventory = await tx<{ status: string; emplacement_id: string }>`
          select status, emplacement_id from inventaires where id = ${inventoryId}
        `;
        if (!inventory[0]) throw new Refusal("Cet inventaire est introuvable.");
        if (inventory[0].status !== "brouillon") throw new Refusal("Un inventaire validé ne se modifie plus.");
        const article = await tx<{ id: string }>`select id from articles where id = ${articleId} and active`;
        if (!article[0]) throw new Refusal("Cet article est introuvable ou inactif.");
        const existing = await tx<{ id: string }>`
          select id from lignes_inventaire where inventaire_id = ${inventoryId} and article_id = ${articleId}
        `;
        if (existing[0]) throw new Refusal("Cet article est déjà dans le comptage.");
        const stock = await tx<{ qty: string }>`
          select qty::text from soldes
          where article_id = ${articleId} and emplacement_id = ${inventory[0].emplacement_id}
        `;
        await tx`
          insert into lignes_inventaire (id, inventaire_id, article_id, qty_theorique, qty_comptee)
          values (
            ${crypto.randomUUID()}, ${inventoryId}, ${articleId}, ${asNumber(stock[0]?.qty)}, ${counted}
          )
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });

export const validateInventory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<InventoryResult<InventoryContext>> => {
    const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const inventoryId = String(body.inventoryId ?? "");
    const motif = String(body.motif ?? "").trim();
    const missingMotif = motifIssue(motif);
    if (missingMotif) return { ok: false, message: missingMotif };

    const { getSql, withTransaction } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.adjust")) return { ok: false, message: VALIDATE };
    const people = await sql<{ name: string }>`select name from "user" where id = ${context.userId}`;
    const actorName = people[0]?.name || "Inconnu";

    try {
      await withTransaction(async (tx) => {
        const inventory = await tx<{ status: string; number: string; emplacement_id: string }>`
          select status, number, emplacement_id from inventaires where id = ${inventoryId}
        `;
        if (!inventory[0]) throw new Refusal("Cet inventaire est introuvable.");
        if (inventory[0].status !== "brouillon") throw new Refusal("Cet inventaire est déjà validé.");
        const lines = await tx<{ article_id: string; theorique: string; comptee: string | null }>`
          select article_id, qty_theorique::text as theorique, qty_comptee::text as comptee
          from lignes_inventaire
          where inventaire_id = ${inventoryId}
        `;
        if (lines.length === 0) throw new Refusal("Ajoutez au moins un article avant de valider.");
        for (const line of lines) {
          if (line.comptee === null) throw new Refusal("Chaque ligne doit avoir un compté.");
          const counted = asNumber(line.comptee);
          const theoretical = asNumber(line.theorique);
          const currentRows = await tx<{ qty: string }>`
            select qty::text from soldes
            where article_id = ${line.article_id} and emplacement_id = ${inventory[0].emplacement_id}
          `;
          const current = asNumber(currentRows[0]?.qty);
          const stale = staleIssue(theoretical, current);
          if (stale) throw new Refusal(stale);
          const delta = gap(theoretical, counted);
          const kind = adjustmentOf(delta);
          if (kind === "aucun") continue;
          if (delta > 0) {
            const updated = await tx<{ qty: string }>`
              insert into soldes (article_id, emplacement_id, qty)
              values (${line.article_id}, ${inventory[0].emplacement_id}, ${delta})
              on conflict (article_id, emplacement_id)
              do update set qty = soldes.qty + excluded.qty
              where soldes.qty = ${theoretical}
              returning qty::text
            `;
            if (updated.length === 0) {
              throw new Refusal("Le stock a bougé depuis le début du comptage. Rouvrez l'inventaire.");
            }
          } else {
            const updated = await tx<{ qty: string }>`
              update soldes
              set qty = qty + ${delta}
              where article_id = ${line.article_id}
                and emplacement_id = ${inventory[0].emplacement_id}
                and qty = ${theoretical}
                and qty + ${delta} >= 0
              returning qty::text
            `;
            if (updated.length === 0) throw new Refusal("Le stock a bougé depuis le début du comptage. Rouvrez l'inventaire.");
          }
          await tx`
            insert into mouvements (
              id, kind, article_id, emplacement_id, qty, signed_qty, motif, actor_id, actor_name, document
            )
            values (
              ${crypto.randomUUID()}, ${kind}, ${line.article_id}, ${inventory[0].emplacement_id},
              ${Math.abs(delta)}, ${delta}, ${motif}, ${context.userId}, ${actorName}, ${inventory[0].number}
            )
          `;
        }
        await tx`
          update inventaires set status = 'valide', motif = ${motif} where id = ${inventoryId}
        `;
      });
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, message: error.message };
      throw error;
    }
    return { ok: true, data: await loadContext(sql, context.userId) };
  });
