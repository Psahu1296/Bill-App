import React, { useMemo, useRef, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { EmptyState } from "./Page";

export interface Column<Row> {
  id: string;
  header: string;
  cell: (row: Row) => React.ReactNode;
  /** Makes the header a sort button. */
  sortBy?: (row: Row) => string | number;
  /** A CSS grid size, e.g. "120px" or "minmax(160px,2fr)". Default "1fr". */
  width?: string;
  align?: "right";
  /** Leaves the column out below 768px. */
  desktopOnly?: boolean;
}

interface DataTableProps<Row> {
  rows: Row[];
  columns: Column<Row>[];
  rowKey: (row: Row) => string;
  onRowClick?: (row: Row) => void;
  /** Highlights the row whose details are open. */
  selectedKey?: string | null;
  loading?: boolean;
  empty: string;
  rowHeight?: number;
  /** Read out by screen readers. */
  label: string;
}

const VIRTUAL_FROM = 60;
const isDesktop = () => window.matchMedia("(min-width: 768px)").matches;

function useDesktop() {
  const [desktop, setDesktop] = useState(isDesktop);
  React.useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const onChange = () => setDesktop(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return desktop;
}

/** Compact sortable rows. Long lists draw only the rows on screen. */
export function DataTable<Row>({ rows, columns, rowKey, onRowClick, selectedKey, loading, empty, rowHeight = 52, label }: DataTableProps<Row>) {
  const desktop = useDesktop();
  const [sort, setSort] = useState<{ id: string; down: boolean } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const shown = columns.filter((c) => desktop || !c.desktopOnly);
  const template = { gridTemplateColumns: shown.map((c) => c.width ?? "minmax(0,1fr)").join(" ") };

  const sorted = useMemo(() => {
    const sortBy = sort && columns.find((c) => c.id === sort.id)?.sortBy;
    if (!sortBy) return rows;
    const direction = sort.down ? -1 : 1;
    return [...rows].sort((a, b) => {
      const x = sortBy(a), y = sortBy(b);
      return direction * (typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y));
    });
  }, [rows, columns, sort]);

  const virtual = sorted.length >= VIRTUAL_FROM;
  const virtualizer = useWindowVirtualizer({
    count: sorted.length,
    estimateSize: () => rowHeight,
    overscan: 12,
    scrollMargin: listRef.current?.offsetTop ?? 0,
    enabled: virtual,
  });

  const toggleSort = (id: string) =>
    setSort((s) => (s?.id !== id ? { id, down: false } : s.down ? null : { id, down: true }));

  const renderRow = (row: Row, style?: React.CSSProperties) => {
    const key = rowKey(row);
    return (
      <div
        key={key}
        role="row"
        tabIndex={onRowClick ? 0 : undefined}
        aria-selected={selectedKey === key}
        onClick={onRowClick && (() => onRowClick(row))}
        onKeyDown={onRowClick && ((e) => {
          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onRowClick(row); }
        })}
        style={{ ...template, height: rowHeight, ...style }}
        className={`grid w-full items-center gap-3 border-b border-dhaba-border/30 px-4 text-sm outline-none transition-colors ${onRowClick ? "cursor-pointer hover:bg-dhaba-surface-hover focus-visible:bg-dhaba-surface-hover" : ""} ${selectedKey === key ? "bg-dhaba-accent/10 shadow-[inset_3px_0_0_hsl(var(--dhaba-accent))]" : ""}`}
      >
        {shown.map((c) => (
          <div key={c.id} role="cell" className={`min-w-0 truncate ${c.align === "right" ? "text-right tabular-nums" : ""}`}>{c.cell(row)}</div>
        ))}
      </div>
    );
  };

  return (
    <div role="table" aria-label={label} aria-rowcount={sorted.length} className="surface rounded-xl">
      <div role="row" style={template} className="sticky top-[var(--topbar-h)] z-10 grid items-center gap-3 rounded-t-xl border-b border-dhaba-border bg-dhaba-surface px-4 py-2 text-xs font-bold text-dhaba-muted">
        {shown.map((c) => {
          const active = sort?.id === c.id;
          return (
            <div key={c.id} role="columnheader" aria-sort={active ? (sort.down ? "descending" : "ascending") : undefined} className={c.align === "right" ? "text-right" : ""}>
              {c.sortBy ? (
                <button type="button" onClick={() => toggleSort(c.id)} className={`py-1 hover:text-dhaba-text ${active ? "text-dhaba-accent" : ""}`}>
                  {c.header}{active && (sort.down ? " ↓" : " ↑")}
                </button>
              ) : c.header}
            </div>
          );
        })}
      </div>
      <div ref={listRef} role="rowgroup">
        {loading ? (
          Array.from({ length: 8 }, (_, i) => (
            <div key={i} style={{ height: rowHeight }} className="flex items-center border-b border-dhaba-border/30 px-4">
              <div className="h-3.5 animate-pulse rounded bg-dhaba-surface-hover" style={{ width: `${70 - i * 5}%` }} />
            </div>
          ))
        ) : sorted.length === 0 ? (
          <EmptyState title={empty} />
        ) : virtual ? (
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualizer.getVirtualItems().map((item) =>
              renderRow(sorted[item.index], {
                position: "absolute", top: 0, left: 0,
                transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
              }))}
          </div>
        ) : (
          sorted.map((row) => renderRow(row))
        )}
      </div>
    </div>
  );
}
