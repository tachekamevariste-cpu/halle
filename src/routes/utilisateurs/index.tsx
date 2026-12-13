import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { StatusBadge } from "@/components/shell/status-badge";
import { DataTable } from "@/components/shell/data-table";
import { UserForm } from "@/components/identite/user-form";
import { ROLE_LABELS, can, createUserRefusal } from "@/features/identite/permissions";
import { assignMember, deleteMember, getMyAccess, listMembers } from "@/features/identite/server";
import type { Access, Member, RoleKey } from "@/features/identite/types";
import { ROLE_KEYS } from "@/features/identite/types";
import { Users } from "lucide-react";

export const Route = createFileRoute("/utilisateurs/")({
  component: UsersPage,
});

function UsersPage() {
  const [access, setAccess] = useState<Access | null>(null);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyAccess()
      .then(async (mine) => {
        if (cancelled) return;
        setAccess(mine);
        if (!can(mine.role, "users.manage")) {
          setMembers([]);
          return;
        }
        setMembers(await listMembers());
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMessage(error instanceof Error ? error.message : "Les comptes sont illisibles.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function changeRole(member: Member, role: RoleKey) {
    setMessage(null);
    const result = await assignMember({
      data: { userId: member.userId, role, active: member.active },
    });
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setMembers(result.members);
  }

  async function remove(member: Member) {
    setMessage(null);
    const result = await deleteMember({ data: { userId: member.userId } });
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setMembers(result.members);
  }

  const manageable = access ? can(access.role, "users.manage") : false;

  return (
    <Page
      title="Utilisateurs"
      lede="Chaque personne a un rôle. Le droit est vérifié sur le serveur, pas seulement masqué à l'écran."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {access && !manageable ? (
        <p className="rounded-lg bg-oxide-soft px-4 py-3 text-sm text-oxide">
          {createUserRefusal(access.role, "administrateur")}
        </p>
      ) : null}
      {access && manageable ? (
        <UserForm actor={access.role} onCreated={setMembers} />
      ) : null}
      {members && manageable ? (
        <DataTable
          caption="Comptes"
          columns={[
            {
              id: "name",
              header: "Nom",
              cell: (row) => (
                <span>
                  <span className="block font-medium">{row.name}</span>
                  <span className="block text-sm text-muted">{row.email}</span>
                </span>
              ),
            },
            {
              id: "role",
              header: "Rôle",
              cell: (row) =>
                manageable && row.role ? (
                  <select
                    aria-label={`Rôle de ${row.name}`}
                    value={row.role}
                    onChange={(event) => void changeRole(row, event.target.value as RoleKey)}
                    className="min-h-11 rounded-md border border-line bg-bg px-2 text-ink"
                  >
                    {ROLE_KEYS.filter(
                      (role) => role !== "administrateur" || can(access?.role ?? null, "users.assign_admin"),
                    ).map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span>{row.role ? ROLE_LABELS[row.role] : "Sans rôle"}</span>
                ),
            },
            {
              id: "state",
              header: "État",
              cell: (row) => (
                <StatusBadge tone={row.active ? "ok" : "draft"}>
                  {row.active ? "Actif" : "Inactif"}
                </StatusBadge>
              ),
            },
            {
              id: "actions",
              header: "Actions",
              cell: (row) =>
                row.userId === access?.userId ? (
                  <span className="text-sm text-muted">Vous</span>
                ) : (
                  <button
                    type="button"
                    className="min-h-11 rounded-md px-3 text-sm text-oxide hover:bg-oxide-soft"
                    onClick={() => void remove(row)}
                  >
                    Supprimer
                  </button>
                ),
            },
          ]}
          rows={members}
          rowKey={(row) => row.userId}
          emptyIcon={Users}
          emptyTitle="Aucun compte"
          emptyDescription="Le premier administrateur se crée à la connexion. Il ouvre ensuite les autres comptes."
        />
      ) : null}
    </Page>
  );
}
