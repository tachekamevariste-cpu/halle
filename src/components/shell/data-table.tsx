import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/shell/empty-state";

export type TableColumn<Row> = {
  id: string;
  header: string;
  align?: "start" | "end";
  cell: (row: Row) => ReactNode;
};

export const noRows: never[] = [];

export function noKey(_row: never): string {
  return "";
}

export function blank(_row: never): string {
  return "";
}

export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  emptyTitle,
  emptyDescription,
  emptyIcon,
}: {
  caption: string;
  columns: TableColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon: LucideIcon;
}) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg bg-surface shadow-card">
      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line">
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className={`px-4 py-3 text-sm font-medium text-muted ${column.align === "end" ? "text-end" : "text-start"}`}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          {rows.length > 0 ? (
            <tbody>
              {rows.map((row) => (
                <tr key={rowKey(row)} className="border-b border-line last:border-b-0">
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={`px-4 py-3 text-ink tabular-nums ${column.align === "end" ? "text-end" : "text-start"}`}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : null}
        </table>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
      ) : null}
    </div>
  );
}
