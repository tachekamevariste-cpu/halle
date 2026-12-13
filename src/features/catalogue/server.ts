import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { articleSchema, categorySchema } from "@/features/catalogue/schema";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";
import { writeJournal } from "@/features/journal/write";
import {
  articleDeleteRefusal,
  isUnit,
  nameClash,
  normalizeName,
  normalizeReference,
  referenceIssue,
  thresholdIssue,
} from "@/features/catalogue/rules";
import type { Article, CatalogResult, Category, UnitId } from "@/features/catalogue/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

function duplicate(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code: unknown }).code) : "";
  if (code === "23505") return true;
  const message = error instanceof Error ? error.message : "";
  return /unique|duplicate/i.test(message);
}

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toArticle(row: {
  id: string;
  reference: string;
  name: string;
  unit: string;
  threshold: unknown;
  active: boolean;
  category_id: string | null;
  category_name: string | null;
}): Article | null {
  if (!isUnit(row.unit)) return null;
  return {
    id: row.id,
    reference: row.reference,
    name: row.name,
    unit: row.unit,
    threshold: asNumber(row.threshold),
    active: row.active,
    categoryId: row.category_id,
    categoryName: row.category_name,
  };
}

async function listCategoryRows(sql: Sql): Promise<Category[]> {
  const rows = await sql<{ id: string; name: string; articles: number }>`
    select c.id, c.name, count(a.id)::int as articles
    from categories c
    left join articles a on a.category_id = c.id
    group by c.id, c.name
    order by c.name
  `;
  return rows.map((row) => ({ id: row.id, name: row.name, articles: asNumber(row.articles) }));
}

async function listArticleRows(sql: Sql): Promise<Article[]> {
  const rows = await sql<{
    id: string;
    reference: string;
    name: string;
    unit: string;
    threshold: unknown;
    active: boolean;
    category_id: string | null;
    category_name: string | null;
  }>`
    select a.id, a.reference, a.name, a.unit, a.threshold, a.active, a.category_id, c.name as category_name
    from articles a
    left join categories c on c.id = a.category_id
    order by a.reference
  `;
  return rows.flatMap((row) => {
    const article = toArticle(row);
    return article ? [article] : [];
  });
}

const READ_REFUSAL = "Votre rôle ne permet pas de consulter le référentiel.";
const WRITE_REFUSAL = "Votre rôle ne permet pas de modifier le référentiel.";

export const listCategories = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<CatalogResult<Category[]>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return { ok: false, message: READ_REFUSAL };
    return { ok: true, data: await listCategoryRows(sql) };
  });

export const createCategory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<CatalogResult<Category[]>> => {
    const parsed = categorySchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    const name = normalizeName(parsed.data.name);
    const current = await listCategoryRows(sql);
    if (nameClash(current.map((item) => item.name), name)) {
      return { ok: false, message: "Cette catégorie existe déjà." };
    }
    try {
      await sql`insert into categories (id, name) values (${crypto.randomUUID()}, ${name})`;
    } catch (error) {
      if (duplicate(error)) return { ok: false, message: "Cette catégorie existe déjà." };
      throw error;
    }
    return { ok: true, data: await listCategoryRows(sql) };
  });

export const renameCategory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<CatalogResult<Category[]>> => {
    const body = zRecord(data);
    const id = typeof body.id === "string" ? body.id : "";
    const parsed = categorySchema.safeParse({ name: body.name });
    if (!id || !parsed.success) {
      return { ok: false, message: parsed.success ? "Catégorie introuvable." : parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    const current = await listCategoryRows(sql);
    const found = current.find((item) => item.id === id);
    if (!found) return { ok: false, message: "Cette catégorie est introuvable." };
    const name = normalizeName(parsed.data.name);
    if (nameClash(current.map((item) => item.name), name, found.name)) {
      return { ok: false, message: "Cette catégorie existe déjà." };
    }
    try {
      await sql`update categories set name = ${name} where id = ${id}`;
    } catch (error) {
      if (duplicate(error)) return { ok: false, message: "Cette catégorie existe déjà." };
      throw error;
    }
    return { ok: true, data: await listCategoryRows(sql) };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<CatalogResult<Category[]>> => {
    const id = typeof zRecord(data).id === "string" ? String(zRecord(data).id) : "";
    if (!id) return { ok: false, message: "Catégorie introuvable." };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    const current = await listCategoryRows(sql);
    const found = current.find((item) => item.id === id);
    if (!found) return { ok: false, message: "Cette catégorie est introuvable." };
    if (found.articles > 0) return { ok: false, message: "Cette catégorie contient des articles." };
    await sql`delete from categories where id = ${id}`;
    return { ok: true, data: await listCategoryRows(sql) };
  });

export const listArticles = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<CatalogResult<Article[]>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return { ok: false, message: READ_REFUSAL };
    return { ok: true, data: await listArticleRows(sql) };
  });

export const countActiveArticles = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<number> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return 0;
    const rows = await sql<{ n: number }>`select count(*)::int as n from articles where active`;
    return asNumber(rows[0]?.n);
  });

export const getArticle = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: unknown) => (typeof id === "string" ? id : ""))
  .handler(async ({ data, context }): Promise<CatalogResult<Article>> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "stock.read")) return { ok: false, message: READ_REFUSAL };
    const articles = await listArticleRows(sql);
    const found = articles.find((item) => item.id === data);
    if (!found) return { ok: false, message: "Cet article est introuvable." };
    return { ok: true, data: found };
  });

async function saveArticle(
  sql: Sql,
  draft: {
    reference: string;
    name: string;
    unit: UnitId;
    threshold: number;
    active: boolean;
    categoryId: string | null;
  },
  id: string | null,
  actorId: string,
): Promise<CatalogResult<Article>> {
  const articles = await listArticleRows(sql);
  const current = id ? articles.find((item) => item.id === id) : undefined;
  if (id && !current) return { ok: false, message: "Cet article est introuvable." };
  const reference = normalizeReference(draft.reference);
  const issue = referenceIssue(
    reference,
    articles.map((item) => item.reference),
    current?.reference,
  );
  if (issue) return { ok: false, message: issue };
  const name = normalizeName(draft.name);
  if (!name) return { ok: false, message: "Indiquez une désignation." };
  const threshold = thresholdIssue(draft.threshold);
  if (threshold) return { ok: false, message: threshold };
  if (!isUnit(draft.unit)) return { ok: false, message: "Choisissez une unité." };
  if (draft.categoryId) {
    const categories = await listCategoryRows(sql);
    if (!categories.some((item) => item.id === draft.categoryId)) {
      return { ok: false, message: "Cette catégorie est introuvable." };
    }
  }
  const articleId = id ?? crypto.randomUUID();
  try {
    if (id) {
      await sql`
        update articles
        set reference = ${reference},
            name = ${name},
            unit = ${draft.unit},
            threshold = ${draft.threshold},
            active = ${draft.active},
            category_id = ${draft.categoryId}
        where id = ${id}
      `;
    } else {
      await sql`
        insert into articles (id, reference, name, unit, threshold, active, category_id)
        values (${articleId}, ${reference}, ${name}, ${draft.unit}, ${draft.threshold}, ${draft.active}, ${draft.categoryId})
      `;
    }
  } catch (error) {
    if (duplicate(error)) return { ok: false, message: "Cette référence existe déjà." };
    throw error;
  }
  if (current?.active && !draft.active) {
    await writeJournal(sql, {
      actorId,
      action: "Article désactivé",
      target: `${reference} — ${name}`,
      detail: "L'article ne se commande plus et ne sort plus.",
    });
  }
  const saved = (await listArticleRows(sql)).find((item) => item.id === articleId);
  if (!saved) return { ok: false, message: "Cet article est introuvable." };
  return { ok: true, data: saved };
}

export const createArticle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<CatalogResult<Article>> => {
    const parsed = articleSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    return saveArticle(sql, parsed.data, null, context.userId);
  });

export const updateArticle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<CatalogResult<Article>> => {
    const body = zRecord(data);
    const id = typeof body.id === "string" ? body.id : "";
    const parsed = articleSchema.safeParse(body);
    if (!id || !parsed.success) {
      return { ok: false, message: parsed.success ? "Cet article est introuvable." : parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    return saveArticle(sql, parsed.data, id, context.userId);
  });

async function movementCount(sql: Sql, articleId: string): Promise<number> {
  const tables = await sql<{ present: boolean }>`
    select to_regclass('public.mouvements') is not null as present
  `;
  if (!tables[0]?.present) return 0;
  const rows = await sql<{ n: number }>`
    select count(*)::int as n from mouvements where article_id = ${articleId}
  `;
  return asNumber(rows[0]?.n);
}

export const deleteArticle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<CatalogResult<Article[]>> => {
    const id = typeof zRecord(data).id === "string" ? String(zRecord(data).id) : "";
    if (!id) return { ok: false, message: "Cet article est introuvable." };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "catalogue.write")) return { ok: false, message: WRITE_REFUSAL };
    const articles = await listArticleRows(sql);
    const found = articles.find((item) => item.id === id);
    if (!found) return { ok: false, message: "Cet article est introuvable." };
    let movements = 0;
    try {
      movements = await movementCount(sql, id);
    } catch {
      return { ok: false, message: "Cet article ne peut pas être supprimé tant que son historique n'est pas vérifié." };
    }
    const refusal = articleDeleteRefusal(movements);
    if (refusal) return { ok: false, message: refusal };
    await writeJournal(sql, {
      actorId: context.userId,
      action: "Article supprimé",
      target: `${found.reference} — ${found.name}`,
      detail: "Aucune ligne d'historique.",
    });
    await sql`delete from articles where id = ${id}`;
    return { ok: true, data: await listArticleRows(sql) };
  });

function zRecord(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object") return data as Record<string, unknown>;
  return {};
}
