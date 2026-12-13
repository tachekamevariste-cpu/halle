import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/shell/page";
import { LocationTree } from "@/components/entrepots/location-tree";
import { getWarehouse } from "@/features/entrepots/server";
import type { Warehouse } from "@/features/entrepots/types";
import { can } from "@/features/identite/permissions";
import { getMyAccess } from "@/features/identite/server";

export const Route = createFileRoute("/entrepots/")({
  component: WarehousePage,
});

function WarehousePage() {
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyAccess(), getWarehouse()])
      .then(([access, result]) => {
        if (cancelled) return;
        setCanWrite(can(access.role, "catalogue.write"));
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        setWarehouse(result.data);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "L'entrepôt est illisible.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page
      title="Entrepôt"
      lede="Un seul site. On y ajoute des emplacements, pas un deuxième entrepôt. Les quantités viendront des mouvements."
    >
      {message ? <p className="text-sm text-oxide">{message}</p> : null}
      {warehouse ? (
        <LocationTree warehouse={warehouse} canWrite={canWrite} onChange={setWarehouse} />
      ) : message ? null : (
        <p className="text-sm text-muted">Chargement…</p>
      )}
    </Page>
  );
}
