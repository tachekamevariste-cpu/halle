import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ScrollText } from "lucide-react";
import { Page } from "@/components/shell/page";
import { DataTable } from "@/components/shell/data-table";
import { EmptyState } from "@/components/shell/empty-state";
import { listJournal, type JournalRow } from "@/features/journal/server";
import { formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/audit/")({
  component: JournalPage,
});

function JournalPage() {
  const [rows, setRows] = useState<JournalRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listJournal()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setRows(result.data);
      })
      .catch(() => {
        if (!cancelled) setMessage("Le journal est illisible.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page
      title="Journal"
      lede="Actions sensibles qui ne sont pas des mouvements. Ce journal ne se modifie pas et ne s'efface pas."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {rows && rows.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="Journal vide"
          description="Un changement de rôle, une désactivation d'article ou une suppression de compte apparaîtra ici."
        />
      ) : null}
      {rows && rows.length > 0 ? (
        <DataTable
          caption="Journal"
          columns={[
            { id: "when", header: "Date", cell: (row) => formatDateTime(new Date(row.when)) },
            { id: "who", header: "Auteur", cell: (row) => row.actor },
            { id: "action", header: "Action", cell: (row) => row.action },
            { id: "target", header: "Cible", cell: (row) => row.target },
            { id: "detail", header: "Détail", cell: (row) => row.detail },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyIcon={ScrollText}
          emptyTitle="Journal vide"
          emptyDescription="Les mouvements restent dans leur propre historique."
        />
      ) : null}
    </Page>
  );
}
