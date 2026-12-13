import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { DataTable, type TableColumn } from "@/components/shell/data-table";

export function Page({
  eyebrow,
  title,
  lede,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-sm font-semibold tracking-wide text-pine uppercase">{eyebrow}</p>
          ) : null}
          <h1 className="font-display text-3xl text-ink md:text-4xl">{title}</h1>
          {lede ? <p className="mt-2 max-w-2xl text-muted">{lede}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function RegisterPage<Row>({
  title,
  lede,
  columns,
  rows,
  rowKey,
  emptyTitle,
  emptyDescription,
  emptyIcon,
}: {
  title: string;
  lede: string;
  columns: TableColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon: LucideIcon;
}) {
  return (
    <Page title={title} lede={lede}>
      <DataTable
        caption={title}
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        emptyIcon={emptyIcon}
      />
    </Page>
  );
}
