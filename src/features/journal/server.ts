import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { can } from "@/features/identite/permissions";
import { ensureActor } from "@/features/identite/server";

export type JournalRow = {
  id: string;
  when: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
};

export type JournalResult = { ok: true; data: JournalRow[] } | { ok: false; message: string };

function whenOf(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export const listJournal = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<JournalResult> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const actor = await ensureActor(sql, context.userId);
    if (!can(actor, "users.manage")) {
      return { ok: false, message: "Votre rôle ne permet pas de lire le journal." };
    }
    const rows = await sql<{
      id: string;
      created_at: string | Date;
      actor_name: string;
      action: string;
      target: string;
      detail: string;
    }>`
      select id, created_at, actor_name, action, target, detail
      from journal
      order by created_at desc
      limit 200
    `;
    return {
      ok: true,
      data: rows.map((row) => ({
        id: row.id,
        when: whenOf(row.created_at),
        actor: row.actor_name,
        action: row.action,
        target: row.target,
        detail: row.detail,
      })),
    };
  });
