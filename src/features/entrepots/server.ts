import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { createLocationSchema, updateLocationSchema } from "@/features/entrepots/schema";
import {
  deactivateDefaultRefusal,
  deleteLocationRefusal,
  locationCodeIssue,
  normalizeCode,
  normalizePlaceName,
  secondWarehouseRefusal,
} from "@/features/entrepots/rules";
import type { Location, Warehouse, WarehouseResult } from "@/features/entrepots/types";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

const READ_REFUSAL = "Votre rôle ne permet pas de consulter l'entrepôt.";
const WRITE_REFUSAL = "Votre rôle ne permet pas de modifier les emplacements.";

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function duplicate(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code: unknown }).code) : "";
  if (code === "23505") return true;
  const message = error instanceof Error ? error.message : "";
  return /unique|duplicate/i.test(message);
}

function record(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object") return data as Record<string, unknown>;
  return {};
}

async function ensureWarehouse(sql: Sql): Promise<{ id: string; name: string }> {
  const rows = await sql<{ id: string; name: string }>`select id, name from entrepot order by created_at limit 1`;
  const found = rows[0];
  if (found) return found;
  await sql`insert into entrepot (id, name) values ('principal', 'Principal')`;
  await sql`
    insert into emplacements (id, entrepot_id, code, name, is_default, active)
    values ('principal', 'principal', 'PRINCIPAL', 'Principal', true, true)
    on conflict (id) do nothing
  `;
  return { id: "principal", name: "Principal" };
}

async function listLocations(sql: Sql, warehouseId: string): Promise<Location[]> {
  const rows = await sql<{
    id: string;
    code: string;
    name: string;
    is_default: boolean;
    active: boolean;
  }>`
    select id, code, name, is_default, active
    from emplacements
    where entrepot_id = ${warehouseId}
    order by is_default desc, code
  `;
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    isDefault: row.is_default,
    active: row.active,
    articles: 0,
    quantity: 0,
  }));
}

async function loadWarehouse(sql: Sql): Promise<Warehouse> {
  const warehouse = await ensureWarehouse(sql);
  return { ...warehouse, locations: await listLocations(sql, warehouse.id) };
}

export const getWarehouse = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<WarehouseResult<Warehouse>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return { ok: false, message: READ_REFUSAL };
    return { ok: true, data: await loadWarehouse(sql) };
  });

export const createWarehouse = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<WarehouseResult<Warehouse>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "settings.manage")) return { ok: false, message: WRITE_REFUSAL };
    const rows = await sql<{ n: number }>`select count(*)::int as n from entrepot`;
    const refusal = secondWarehouseRefusal(asNumber(rows[0]?.n));
    if (refusal) return { ok: false, message: refusal };
    return { ok: true, data: await loadWarehouse(sql) };
  });

export const createLocation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<WarehouseResult<Warehouse>> => {
    const parsed = createLocationSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    const warehouse = await ensureWarehouse(sql);
    const locations = await listLocations(sql, warehouse.id);
    const code = normalizeCode(parsed.data.code);
    const issue = locationCodeIssue(code, locations.map((item) => item.code));
    if (issue) return { ok: false, message: issue };
    const name = normalizePlaceName(parsed.data.name);
    if (!name) return { ok: false, message: "Indiquez un nom." };
    try {
      await sql`
        insert into emplacements (id, entrepot_id, code, name, is_default, active)
        values (${crypto.randomUUID()}, ${warehouse.id}, ${code}, ${name}, false, true)
      `;
    } catch (error) {
      if (duplicate(error)) return { ok: false, message: "Cet emplacement existe déjà." };
      throw error;
    }
    return { ok: true, data: await loadWarehouse(sql) };
  });

export const updateLocation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<WarehouseResult<Warehouse>> => {
    const parsed = updateLocationSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    const warehouse = await ensureWarehouse(sql);
    const locations = await listLocations(sql, warehouse.id);
    const current = locations.find((item) => item.id === parsed.data.id);
    if (!current) return { ok: false, message: "Cet emplacement est introuvable." };
    const code = current.isDefault ? current.code : normalizeCode(parsed.data.code);
    const issue = locationCodeIssue(
      code,
      locations.map((item) => item.code),
      current.code,
    );
    if (issue) return { ok: false, message: issue };
    const active = current.isDefault ? true : parsed.data.active;
    const blocked = deactivateDefaultRefusal(current.isDefault, active);
    if (blocked) return { ok: false, message: blocked };
    const name = normalizePlaceName(parsed.data.name);
    if (!name) return { ok: false, message: "Indiquez un nom." };
    try {
      await sql`
        update emplacements
        set code = ${code}, name = ${name}, active = ${active}
        where id = ${current.id} and entrepot_id = ${warehouse.id}
      `;
    } catch (error) {
      if (duplicate(error)) return { ok: false, message: "Cet emplacement existe déjà." };
      throw error;
    }
    return { ok: true, data: await loadWarehouse(sql) };
  });

async function movementCount(sql: Sql, locationId: string): Promise<number> {
  const tables = await sql<{ present: boolean }>`
    select to_regclass('public.mouvements') is not null as present
  `;
  if (!tables[0]?.present) return 0;
  const rows = await sql<{ n: number }>`
    select count(*)::int as n from mouvements where emplacement_id = ${locationId}
  `;
  return asNumber(rows[0]?.n);
}

export const deleteLocation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<WarehouseResult<Warehouse>> => {
    const id = typeof record(data).id === "string" ? String(record(data).id) : "";
    if (!id) return { ok: false, message: "Cet emplacement est introuvable." };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    const warehouse = await ensureWarehouse(sql);
    const current = (await listLocations(sql, warehouse.id)).find((item) => item.id === id);
    if (!current) return { ok: false, message: "Cet emplacement est introuvable." };
    let movements = 0;
    try {
      movements = await movementCount(sql, id);
    } catch {
      return {
        ok: false,
        message: "Cet emplacement ne peut pas être supprimé tant que son historique n'est pas vérifié.",
      };
    }
    const refusal = deleteLocationRefusal({ isDefault: current.isDefault, movements });
    if (refusal) return { ok: false, message: refusal };
    await sql`delete from emplacements where id = ${id} and entrepot_id = ${warehouse.id}`;
    return { ok: true, data: await loadWarehouse(sql) };
  });
