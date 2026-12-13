import {
  PERMISSION_LABELS,
  ROLE_LABELS,
  permissionsFor,
} from "@/features/identite/permissions";
import { PERMISSIONS, ROLE_KEYS, type RoleKey } from "@/features/identite/types";

export function RoleMatrix({ current }: { current: RoleKey | null }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg bg-surface shadow-card">
      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse text-left">
          <caption className="sr-only">Droits par rôle</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-3 text-sm font-medium text-muted">
                Rôle
              </th>
              {PERMISSIONS.map((permission) => (
                <th
                  key={permission}
                  scope="col"
                  className="px-3 py-3 text-sm font-medium text-muted"
                >
                  {PERMISSION_LABELS[permission]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLE_KEYS.map((role) => {
              const granted = new Set(permissionsFor(role));
              const mine = role === current;
              return (
                <tr key={role} className={`border-b border-line last:border-b-0 ${mine ? "bg-sky-soft" : ""}`}>
                  <th scope="row" className="px-4 py-3 text-start font-medium text-ink">
                    {ROLE_LABELS[role]}
                    {mine ? <span className="mt-1 block text-sm font-normal text-sky">Votre rôle</span> : null}
                  </th>
                  {PERMISSIONS.map((permission) => (
                    <td key={permission} className="px-3 py-3 text-sm text-ink">
                      {granted.has(permission) ? "Oui" : "Non"}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
