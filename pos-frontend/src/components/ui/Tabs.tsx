import { useId } from "react";
import { motion } from "framer-motion";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  disabled?: boolean;
}

interface TabsProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Read out by screen readers, e.g. "Order status". */
  label: string;
}

/** One row of choices: filters and page sections. Scrolls sideways when it runs out of room. */
export function Tabs<T extends string>({ items, value, onChange, label }: TabsProps<T>) {
  const pillId = useId();
  return (
    <div role="group" aria-label={label} className="scrollbar-none flex max-w-full gap-1 overflow-x-auto rounded-xl border border-dhaba-border/60 bg-dhaba-surface p-1 w-fit">
      {items.map(({ id, label: text, count, disabled }) => {
        const active = id === value;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(id)}
            className={`relative h-9 shrink-0 whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${active ? "text-dhaba-bg" : "text-dhaba-muted hover:text-dhaba-text"}`}
          >
            {active && <motion.span layoutId={pillId} transition={{ type: "spring", duration: 0.35, bounce: 0.15 }} className="absolute inset-0 rounded-lg bg-gradient-warm" />}
            <span className="relative">
              {text}{count !== undefined && <span className={`ml-1.5 tabular-nums ${active ? "opacity-75" : "opacity-60"}`}>{count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
