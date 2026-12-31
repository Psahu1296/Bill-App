import React, { useState } from "react";
import CatalogRow from "./CatalogRow";
import { toEntry, toggled, type CatalogEntry } from "./catalog";
import { Button } from "../ui";
import type { Dish } from "../../types";

interface AddFromMenuProps {
  /** Menu dishes the saved list does not have yet. */
  dishes: Dish[];
  adding: boolean;
  onAdd: (dishes: CatalogEntry[], done: () => void) => void;
}

const AddFromMenu: React.FC<AddFromMenuProps> = ({ dishes, adding, onAdd }) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const allSelected = selected.size === dishes.length;

  const add = () => {
    const chosen = dishes.filter((d) => selected.has(d.name)).map(toEntry);
    if (chosen.length) onAdd(chosen, () => setSelected(new Set()));
  };

  return (
    <details>
      <summary className="flex min-h-9 cursor-pointer items-center text-sm font-semibold text-dhaba-accent">
        Add menu dishes to the saved list ({dishes.length})
      </summary>
      <div className="flex justify-end gap-2 py-2">
        <Button size="sm" variant="ghost" onClick={() => setSelected(allSelected ? new Set() : new Set(dishes.map((d) => d.name)))}>
          {allSelected ? "Clear" : "Select all"}
        </Button>
        <Button size="sm" loading={adding} disabled={selected.size === 0} onClick={add}>Add {selected.size || ""}</Button>
      </div>
      {dishes.map((dish) => (
        <CatalogRow
          key={dish.name}
          dish={toEntry(dish)}
          selected={selected.has(dish.name)}
          onToggle={() => setSelected((s) => toggled(s, dish.name))}
        />
      ))}
    </details>
  );
};

export default AddFromMenu;
