type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

export async function writeJournal(
  sql: Sql,
  entry: { actorId: string; action: string; target: string; detail: string },
): Promise<void> {
  const people = await sql<{ name: string }>`select name from "user" where id = ${entry.actorId}`;
  await sql`
    insert into journal (id, action, target, detail, actor_id, actor_name)
    values (
      ${crypto.randomUUID()},
      ${entry.action},
      ${entry.target},
      ${entry.detail},
      ${entry.actorId},
      ${people[0]?.name || "Inconnu"}
    )
  `;
}
