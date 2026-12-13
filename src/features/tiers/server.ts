import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";
import type { Permission } from "@/features/identite/types";
import { partySchema } from "@/features/tiers/schema";
import {
  deletePartyRefusal,
  normalizePartyName,
  partyNameIssue,
  phoneIssue,
} from "@/features/tiers/rules";
import type { Party, PartyDraft, PartyKind, PartyResult } from "@/features/tiers/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

const READ_REFUSAL = "Votre rôle ne permet pas de consulter ces fiches.";

function missing(kind: PartyKind): string {
  return kind === "fournisseur" ? "Ce fournisseur est introuvable." : "Ce client est introuvable.";
}

function writeRefusal(kind: PartyKind): string {
  return kind === "fournisseur"
    ? "Votre rôle ne permet pas de modifier les fournisseurs."
    : "Votre rôle ne permet pas de modifier les clients.";
}

function writePermission(kind: PartyKind): Permission {
  return kind === "fournisseur" ? "purchases.write" : "sales.write";
}

function asRecord(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object") return data as Record<string, unknown>;
  return {};
}

function duplicate(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code: unknown }).code) : "";
  if (code === "23505") return true;
  const message = error instanceof Error ? error.message : "";
  return /unique|duplicate/i.test(message);
}

type PartyRow = { id: string; name: string; email: string; phone: string; city: string; active: boolean };

function toParty(kind: PartyKind, row: PartyRow): Party {
  return { id: row.id, kind, name: row.name, email: row.email, phone: row.phone, city: row.city, active: row.active };
}

async function listRows(sql: Sql, kind: PartyKind): Promise<Party[]> {
  const rows =
    kind === "fournisseur"
      ? await sql<PartyRow>`select id, name, email, phone, city, active from fournisseurs order by name`
      : await sql<PartyRow>`select id, name, email, phone, city, active from clients order by name`;
  return rows.map((row) => toParty(kind, row));
}

async function documentCount(sql: Sql, kind: PartyKind, id: string): Promise<number> {
  if (kind === "fournisseur") {
    const present = await sql<{ present: boolean }>`
      select to_regclass('public.commandes_achat') is not null as present
    `;
    if (!present[0]?.present) return 0;
    const rows = await sql<{ n: number }>`
      select count(*)::int as n from commandes_achat where fournisseur_id = ${id}
    `;
    return Number(rows[0]?.n ?? 0);
  }
  const present = await sql<{ present: boolean }>`
    select to_regclass('public.commandes_vente') is not null as present
  `;
  if (!present[0]?.present) return 0;
  const rows = await sql<{ n: number }>`
    select count(*)::int as n from commandes_vente where client_id = ${id}
  `;
  return Number(rows[0]?.n ?? 0);
}

function clean(draft: PartyDraft): { name: string; email: string; phone: string; city: string; active: boolean } | { error: string } {
  const name = normalizePartyName(draft.name);
  const email = draft.email.trim().toLowerCase();
  const phone = draft.phone.trim();
  const city = draft.city.trim().replace(/\s+/g, " ");
  const phoneError = phoneIssue(phone);
  if (phoneError) return { error: phoneError };
  return { name, email, phone, city, active: draft.active };
}

async function save(sql: Sql, kind: PartyKind, draft: PartyDraft, id: string | null): Promise<PartyResult<Party>> {
  const rows = await listRows(sql, kind);
  const current = id ? rows.find((item) => item.id === id) : undefined;
  if (id && !current) return { ok: false, message: missing(kind) };
  const cleaned = clean(draft);
  if ("error" in cleaned) return { ok: false, message: cleaned.error };
  const issue = partyNameIssue(cleaned.name, rows.map((item) => item.name), current?.name);
  if (issue) return { ok: false, message: issue };
  const partyId = id ?? crypto.randomUUID();
  try {
    if (kind === "fournisseur" && id) {
      await sql`
        update fournisseurs
        set name = ${cleaned.name}, email = ${cleaned.email}, phone = ${cleaned.phone}, city = ${cleaned.city}, active = ${cleaned.active}
        where id = ${id}
      `;
    } else if (kind === "fournisseur") {
      await sql`
        insert into fournisseurs (id, name, email, phone, city, active)
        values (${partyId}, ${cleaned.name}, ${cleaned.email}, ${cleaned.phone}, ${cleaned.city}, ${cleaned.active})
      `;
    } else if (id) {
      await sql`
        update clients
        set name = ${cleaned.name}, email = ${cleaned.email}, phone = ${cleaned.phone}, city = ${cleaned.city}, active = ${cleaned.active}
        where id = ${id}
      `;
    } else {
      await sql`
        insert into clients (id, name, email, phone, city, active)
        values (${partyId}, ${cleaned.name}, ${cleaned.email}, ${cleaned.phone}, ${cleaned.city}, ${cleaned.active})
      `;
    }
  } catch (error) {
    if (duplicate(error)) return { ok: false, message: "Ce nom est déjà utilisé." };
    throw error;
  }
  const saved = (await listRows(sql, kind)).find((item) => item.id === partyId);
  if (!saved) return { ok: false, message: missing(kind) };
  return { ok: true, data: saved };
}

async function guard(sql: Sql, userId: string, permission: Permission, refusal: string): Promise<string | null> {
  const actor = await ensureActor(sql, userId);
  if (!can(actor, permission)) return refusal;
  return null;
}

async function readList(userId: string, kind: PartyKind): Promise<PartyResult<Party[]>> {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const refusal = await guard(sql, userId, "stock.read", READ_REFUSAL);
  if (refusal) return { ok: false, message: refusal };
  return { ok: true, data: await listRows(sql, kind) };
}

async function readOne(userId: string, kind: PartyKind, id: string): Promise<PartyResult<Party>> {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const refusal = await guard(sql, userId, "stock.read", READ_REFUSAL);
  if (refusal) return { ok: false, message: refusal };
  const found = (await listRows(sql, kind)).find((item) => item.id === id);
  if (!found) return { ok: false, message: missing(kind) };
  return { ok: true, data: found };
}

async function createOne(userId: string, kind: PartyKind, data: unknown): Promise<PartyResult<Party>> {
  const parsed = partySchema.safeParse(data);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const refusal = await guard(sql, userId, writePermission(kind), writeRefusal(kind));
  if (refusal) return { ok: false, message: refusal };
  return save(sql, kind, parsed.data, null);
}

async function updateOne(userId: string, kind: PartyKind, data: unknown): Promise<PartyResult<Party>> {
  const body = asRecord(data);
  const id = typeof body.id === "string" ? body.id : "";
  const parsed = partySchema.safeParse(body);
  if (!id || !parsed.success) {
    return {
      ok: false,
      message: parsed.success ? missing(kind) : parsed.error.issues[0]?.message ?? "Saisie invalide.",
    };
  }
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const refusal = await guard(sql, userId, writePermission(kind), writeRefusal(kind));
  if (refusal) return { ok: false, message: refusal };
  return save(sql, kind, parsed.data, id);
}

async function deleteOne(userId: string, kind: PartyKind, data: unknown): Promise<PartyResult<Party[]>> {
  const id = typeof asRecord(data).id === "string" ? String(asRecord(data).id) : "";
  if (!id) return { ok: false, message: missing(kind) };
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const refusal = await guard(sql, userId, writePermission(kind), writeRefusal(kind));
  if (refusal) return { ok: false, message: refusal };
  const current = (await listRows(sql, kind)).find((item) => item.id === id);
  if (!current) return { ok: false, message: missing(kind) };
  let documents = 0;
  try {
    documents = await documentCount(sql, kind, id);
  } catch {
    return { ok: false, message: "Cette fiche ne peut pas être supprimée tant que ses commandes ne sont pas vérifiées." };
  }
  const blocked = deletePartyRefusal(documents, kind);
  if (blocked) return { ok: false, message: blocked };
  if (kind === "fournisseur") await sql`delete from fournisseurs where id = ${id}`;
  else await sql`delete from clients where id = ${id}`;
  return { ok: true, data: await listRows(sql, kind) };
}

export const listSuppliers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => readList(context.userId, "fournisseur"));

export const getSupplier = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: unknown) => (typeof id === "string" ? id : ""))
  .handler(async ({ data, context }) => readOne(context.userId, "fournisseur", data));

export const createSupplier = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => createOne(context.userId, "fournisseur", data));

export const updateSupplier = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => updateOne(context.userId, "fournisseur", data));

export const deleteSupplier = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => deleteOne(context.userId, "fournisseur", data));

export const listCustomers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => readList(context.userId, "client"));

export const getCustomer = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: unknown) => (typeof id === "string" ? id : ""))
  .handler(async ({ data, context }) => readOne(context.userId, "client", data));

export const createCustomer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => createOne(context.userId, "client", data));

export const updateCustomer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => updateOne(context.userId, "client", data));

export const deleteCustomer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }) => deleteOne(context.userId, "client", data));
