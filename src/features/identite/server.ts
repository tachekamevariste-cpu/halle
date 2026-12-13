import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { assignMemberSchema, createMemberSchema } from "@/features/identite/schema";
import {
  can,
  createUserRefusal,
  decideCreateUser,
  permissionsFor,
  ROLE_LABELS,
} from "@/features/identite/permissions";
import { writeJournal } from "@/features/journal/write";
import { ROLE_KEYS, type Access, type Member, type RoleKey } from "@/features/identite/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

function isRole(value: string): value is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(value);
}

async function actorRole(sql: Sql, userId: string): Promise<RoleKey | null> {
  const rows = await sql<{ role: string; active: boolean }>`
    select role, active from membres where user_id = ${userId}
  `;
  const row = rows[0];
  if (!row?.active || !isRole(row.role)) return null;
  return row.role;
}

export async function ensureActor(sql: Sql, userId: string): Promise<RoleKey | null> {
  await ensureMembership(sql, userId);
  return actorRole(sql, userId);
}

async function ensureMembership(sql: Sql, userId: string): Promise<void> {
  const existing = await sql<{ user_id: string }>`
    select user_id from membres where user_id = ${userId}
  `;
  if (existing.length > 0) return;
  await sql`
    insert into membres (user_id, role, active)
    select ${userId}, 'administrateur', true
    where not exists (
      select 1 from membres where role = 'administrateur' and active
    )
  `;
}

async function listRows(sql: Sql): Promise<Member[]> {
  const rows = await sql<{
    user_id: string;
    name: string;
    email: string;
    role: string;
    active: boolean;
  }>`
    select u.id as user_id, u.name, u.email, m.role, m.active
    from membres m
    join "user" u on u.id = m.user_id
    order by u.name
  `;
  return rows.flatMap((row) =>
    isRole(row.role)
      ? [
          {
            userId: row.user_id,
            name: row.name,
            email: row.email,
            role: row.role,
            active: row.active,
          },
        ]
      : [],
  );
}

export const registrationOpen = createServerFn({ method: "GET" }).handler(async () => {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ n: number }>`
    select count(*)::int as n from membres where role = 'administrateur' and active
  `;
  return { open: (rows[0]?.n ?? 0) === 0 };
});

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Access> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await ensureMembership(sql, context.userId);
    const people = await sql<{ name: string; email: string }>`
      select name, email from "user" where id = ${context.userId}
    `;
    const role = await actorRole(sql, context.userId);
    const me = people[0];
    return {
      userId: context.userId,
      name: me?.name ?? "",
      email: me?.email ?? "",
      role,
      active: role !== null,
      permissions: permissionsFor(role),
    };
  });

export const listMembers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Member[]> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await ensureMembership(sql, context.userId);
    const actor = await actorRole(sql, context.userId);
    if (!can(actor, "users.manage")) return [];
    return listRows(sql);
  });

export type MemberAction =
  | { ok: true; members: Member[] }
  | { ok: false; message: string };

export const createMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<MemberAction> => {
    const parsed = createMemberSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const { hashPassword } = await import("better-auth/crypto");
    const sql = await getSql();
    await ensureMembership(sql, context.userId);
    const actor = await actorRole(sql, context.userId);
    const refusal = createUserRefusal(actor, parsed.data.role);
    if (refusal) return { ok: false, message: refusal };
    if (!decideCreateUser(actor, parsed.data.role).ok) {
      return { ok: false, message: "Votre rôle ne permet pas de créer un compte." };
    }

    const email = parsed.data.email.toLowerCase();
    const taken = await sql<{ id: string }>`select id from "user" where email = ${email}`;
    if (taken.length > 0) return { ok: false, message: "Cet e-mail est déjà utilisé." };

    const hash = await hashPassword(parsed.data.password);
    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    await sql`
      insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
      values (${userId}, ${parsed.data.name}, ${email}, true, ${now}, ${now})
    `;
    await sql`
      insert into account (
        id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt"
      )
      values (${crypto.randomUUID()}, ${userId}, 'credential', ${userId}, ${hash}, ${now}, ${now})
    `;
    await sql`
      insert into membres (user_id, role, active)
      values (${userId}, ${parsed.data.role}, true)
    `;
    await writeJournal(sql, {
      actorId: context.userId,
      action: "Compte créé",
      target: parsed.data.name,
      detail: ROLE_LABELS[parsed.data.role],
    });
    return { ok: true, members: await listRows(sql) };
  });

export const assignMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<MemberAction> => {
    const parsed = assignMemberSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Saisie invalide." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await ensureMembership(sql, context.userId);
    const actor = await actorRole(sql, context.userId);
    const refusal = createUserRefusal(actor, parsed.data.role);
    if (refusal) return { ok: false, message: refusal };

    const current = await sql<{ name: string; role: string; active: boolean }>`
      select u.name, m.role, m.active
      from membres m
      join "user" u on u.id = m.user_id
      where m.user_id = ${parsed.data.userId}
    `;
    const row = current[0];
    if (!row || !isRole(row.role)) return { ok: false, message: "Ce compte est introuvable." };

    const leavesAdmin =
      row.role === "administrateur" &&
      row.active &&
      (parsed.data.role !== "administrateur" || !parsed.data.active);
    if (leavesAdmin) {
      const others = await sql<{ n: number }>`
        select count(*)::int as n
        from membres
        where role = 'administrateur' and active and user_id <> ${parsed.data.userId}
      `;
      if ((others[0]?.n ?? 0) === 0) {
        return { ok: false, message: "Il doit rester un administrateur actif." };
      }
    }

    await sql`
      update membres
      set role = ${parsed.data.role}, active = ${parsed.data.active}
      where user_id = ${parsed.data.userId}
    `;
    const notes: string[] = [];
    if (isRole(row.role) && row.role !== parsed.data.role) {
      notes.push(`Rôle : ${ROLE_LABELS[row.role]} → ${ROLE_LABELS[parsed.data.role]}`);
    }
    if (row.active !== parsed.data.active) {
      notes.push(parsed.data.active ? "Compte réactivé" : "Compte désactivé");
    }
    if (notes.length > 0) {
      await writeJournal(sql, {
        actorId: context.userId,
        action: notes.some((note) => note.startsWith("Rôle")) ? "Rôle changé" : "Compte modifié",
        target: row.name,
        detail: notes.join(". "),
      });
    }
    return { ok: true, members: await listRows(sql) };
  });

export const deleteMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => data)
  .handler(async ({ data, context }): Promise<MemberAction> => {
    const userId = data && typeof data === "object" && "userId" in data ? String(data.userId) : "";
    if (!userId) return { ok: false, message: "Ce compte est introuvable." };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await ensureMembership(sql, context.userId);
    const actor = await actorRole(sql, context.userId);
    if (!can(actor, "users.manage")) {
      return { ok: false, message: "Votre rôle ne permet pas de supprimer un compte." };
    }
    if (userId === context.userId) {
      return { ok: false, message: "Vous ne pouvez pas supprimer votre propre compte." };
    }
    const current = await sql<{ name: string; role: string; active: boolean }>`
      select u.name, m.role, m.active
      from membres m
      join "user" u on u.id = m.user_id
      where m.user_id = ${userId}
    `;
    const row = current[0];
    if (!row) return { ok: false, message: "Ce compte est introuvable." };
    if (row.role === "administrateur" && row.active) {
      const others = await sql<{ n: number }>`
        select count(*)::int as n
        from membres
        where role = 'administrateur' and active and user_id <> ${userId}
      `;
      if ((others[0]?.n ?? 0) === 0) {
        return { ok: false, message: "Il doit rester un administrateur actif." };
      }
    }
    await writeJournal(sql, {
      actorId: context.userId,
      action: "Compte supprimé",
      target: row.name,
      detail: isRole(row.role) ? ROLE_LABELS[row.role] : row.role,
    });
    await sql`delete from session where "userId" = ${userId}`;
    await sql`delete from account where "userId" = ${userId}`;
    await sql`delete from membres where user_id = ${userId}`;
    await sql`delete from "user" where id = ${userId}`;
    return { ok: true, members: await listRows(sql) };
  });
