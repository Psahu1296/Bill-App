import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { getDishes } from "../../https";
import { parseQuickEntry, pickVariant, searchDishes } from "../../utils/quickEntry";
import CustomItemPopover from "../menu/CustomItemPopover";
import VoiceOrderButton from "../menu/VoiceOrderButton";
import DishTile from "./DishTile";
import type { Dish, DishVariant } from "../../types";
import { QK } from "../../constants/queryKeys";

export interface DishBoardHandle {
  focusSearch: () => void;
}

interface Props {
  onAdd: (dish: Dish, variant: DishVariant, qty: number) => void;
  onAddCustom?: (name: string, price: number) => void;
  countOf: (dishId: string, size: string) => number;
}

interface Section { title: string; dishes: Dish[] }

const ALL = "all";
const MOST_ORDERED_LIMIT = 12;
const GRID = "grid gap-2 grid-cols-[repeat(auto-fill,minmax(170px,1fr))]";

const availableFirstByName = (a: Dish, b: Dish) =>
  Number(b.isAvailable) - Number(a.isAvailable) || a.name.localeCompare(b.name);

/** "Most ordered", then one section per category with the rest. */
function allSections(dishes: Dish[]): Section[] {
  const top = dishes
    .filter((d) => d.isAvailable && d.numberOfOrders > 0)
    .sort((a, b) => b.numberOfOrders - a.numberOfOrders)
    .slice(0, MOST_ORDERED_LIMIT);
  const topIds = new Set(top.map((d) => d._id));
  const rest = dishes.filter((d) => !topIds.has(d._id));
  const categories = [...new Set(rest.map((d) => d.category))].sort();
  return [
    { title: "Most ordered", dishes: top },
    ...categories.map((c) => ({ title: c, dishes: rest.filter((d) => d.category === c).sort(availableFirstByName) })),
  ].filter((s) => s.dishes.length > 0);
}

const DishBoard = forwardRef<DishBoardHandle, Props>(({ onAdd, onAddCustom, countOf }, ref) => {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState(ALL);
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({ focusSearch: () => inputRef.current?.focus() }), []);

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: [QK.dishes], queryFn: getDishes });
  const dishes: Dish[] = useMemo(() => data?.data?.data ?? [], [data]);

  // Frozen per set of dishes, not per order count, so tiles never move under a thumb.
  const idKey = dishes.map((d) => d._id).sort().join(",");
  const frozen = useMemo(
    () => allSections(dishes).map((s) => ({ title: s.title, ids: s.dishes.map((d) => d._id) })),
    [idKey]
  );

  const entry = parseQuickEntry(term);
  const matches = searchDishes(dishes, entry.text);
  const categories = [...new Set(dishes.map((d) => d.category))].sort();

  const sections: Section[] = (() => {
    if (entry.text) return [{ title: "", dishes: matches }];
    if (category !== ALL) {
      return [{ title: "", dishes: dishes.filter((d) => d.category === category).sort(availableFirstByName) }];
    }
    const byId = new Map(dishes.map((d) => [d._id, d]));
    return frozen.map((s) => ({ title: s.title, dishes: s.ids.flatMap((id) => byId.get(id) ?? []) }));
  })();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Ctrl/Cmd+Enter belongs to "Send".
    if (e.key !== "Enter" || e.ctrlKey || e.metaKey || !term.trim()) return;
    e.preventDefault();
    const dish = matches[0];
    if (!dish) {
      enqueueSnackbar(`No dish matches "${term.trim()}"`, { variant: "warning" });
      return;
    }
    const variant = pickVariant(dish, entry.size);
    if (!variant) {
      enqueueSnackbar(`${dish.name} has no ${entry.size ?? "priced"} size`, { variant: "warning" });
      return;
    }
    onAdd(dish, variant, entry.quantity);
    setTerm("");
  };

  const chip = (value: string, label: string) => (
    <button
      key={value}
      type="button"
      onClick={() => setCategory(value)}
      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold capitalize border ${
        category === value
          ? "bg-dhaba-accent text-dhaba-bg border-dhaba-accent"
          : "bg-dhaba-card text-dhaba-muted border-dhaba-border/40 hover:text-dhaba-text"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-20 bg-dhaba-bg py-2 flex items-center gap-3">
        <input
          ref={inputRef}
          autoFocus
          type="text"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={'Type "15 roti" or "2 half dal", then Enter'}
          aria-label="Find a dish"
          enterKeyHint="done"
          className="flex-1 min-w-0 glass-input rounded-xl px-4 py-2.5 text-sm text-dhaba-text placeholder-dhaba-muted focus:outline-none focus:ring-1 focus:ring-dhaba-accent/50"
        />
        <VoiceOrderButton onAddToCart={onAdd} />
        {onAddCustom && <CustomItemPopover onAdd={onAddCustom} />}
      </div>

      {isLoading ? (
        <div className={GRID}>
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-dhaba-surface/60" />
          ))}
        </div>
      ) : isError && dishes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-dhaba-danger">Could not load the menu.</p>
          <button type="button" onClick={() => refetch()} className="rounded-xl bg-gradient-warm px-4 py-2 text-sm font-bold text-dhaba-bg">
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto scrollbar-hide">
            {chip(ALL, "All")}
            {categories.map((c) => chip(c, c))}
          </div>

          {sections.every((s) => s.dishes.length === 0) && (
            <p className="py-10 text-center text-sm text-dhaba-muted">No dishes found.</p>
          )}

          {sections.map((section) => (
            <section key={section.title} className="space-y-2">
              {section.title && (
                <h2 className="text-xs font-bold uppercase tracking-wider text-dhaba-muted">{section.title}</h2>
              )}
              <div className={GRID}>
                {section.dishes.map((dish) => (
                  <DishTile
                    key={dish._id}
                    dish={dish}
                    counts={dish.variants.map((v) => countOf(dish._id, v.size)).join(",")}
                    highlighted={dish._id === matches[0]?._id}
                    onAdd={onAdd}
                  />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
});
DishBoard.displayName = "DishBoard";

export default DishBoard;
