import React, { useState } from "react";
import { FaTimes } from "react-icons/fa";
import CatalogRow from "./CatalogRow";
import { nameKey, toggled, type CatalogEntry } from "./catalog";
import { Button } from "../ui";

interface CatalogSectionProps {
  title: string;
  dishes: CatalogEntry[];
  existingNames: Set<string>;
  importing: boolean;
  onImport: (dishes: CatalogEntry[], done: () => void) => void;
  /** Lets a dish be taken off the list. */
  onRemove?: (name: string) => void;
  removing?: boolean;
}

/** One list of dishes to copy into the menu: the ticked ones, or every one not there yet. */
const CatalogSection: React.FC<CatalogSectionProps> = ({ title, dishes, existingNames, importing, onImport, onRemove, removing }) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const fresh = dishes.filter((d) => !existingNames.has(nameKey(d.name)));
  const added = dishes.length - fresh.length;
  const allSelected = selected.size === fresh.length;

  const grouped = fresh.reduce((groups, d) => {
    (groups[d.category] ??= []).push(d);
    return groups;
  }, {} as Record<string, CatalogEntry[]>);

  const importNow = () => {
    const chosen = selected.size > 0 ? dishes.filter((d) => selected.has(d.name)) : fresh;
    if (chosen.length) onImport(chosen, () => setSelected(new Set()));
  };

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <h3 className="mr-auto font-display text-base font-bold text-dhaba-text">{title}</h3>
        {fresh.length > 0 && (
          <>
            <Button size="sm" variant="ghost" onClick={() => setSelected(allSelected ? new Set() : new Set(fresh.map((d) => d.name)))}>
              {allSelected ? "Clear" : "Select all"}
            </Button>
            <Button size="sm" loading={importing} onClick={importNow}>
              {selected.size > 0 ? `Import ${selected.size}` : `Import all ${fresh.length}`}
            </Button>
          </>
        )}
      </div>

      {fresh.length === 0 && <p className="text-sm text-dhaba-muted">Every dish here is in your menu</p>}
      {Object.entries(grouped).map(([category, items]) => (
        <div key={category} className="pt-2">
          <p className="text-xs font-bold capitalize text-dhaba-muted">{category}</p>
          {items.map((dish) => (
            <CatalogRow
              key={dish.name}
              dish={dish}
              selected={selected.has(dish.name)}
              onToggle={() => setSelected((s) => toggled(s, dish.name))}
              action={onRemove && (
                <button type="button" aria-label={`Remove ${dish.name} from the list`} title="Remove from the list" disabled={removing} onClick={() => onRemove(dish.name)} className="icon-btn">
                  <FaTimes />
                </button>
              )}
            />
          ))}
        </div>
      ))}
      {added > 0 && fresh.length > 0 && <p className="pt-2 text-xs text-dhaba-muted">{added} already in the menu</p>}
    </section>
  );
};

export default CatalogSection;
