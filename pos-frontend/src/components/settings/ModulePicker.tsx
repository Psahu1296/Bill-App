import React from "react";
import { FaCheckCircle } from "react-icons/fa";
import { ALL_MODULE_IDS, DATA_MODULES } from "./dataModules";
import { Button } from "../ui";

interface ModulePickerProps {
  selected: string[];
  onChange: (next: string[]) => void;
}

const ModulePicker: React.FC<ModulePickerProps> = ({ selected, onChange }) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between">
      <h3 className="text-sm font-bold text-dhaba-text">Data</h3>
      <Button size="sm" variant="ghost" onClick={() => onChange(selected.length === ALL_MODULE_IDS.length ? [] : ALL_MODULE_IDS)}>
        {selected.length === ALL_MODULE_IDS.length ? "Deselect all" : "Select all"}
      </Button>
    </div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {DATA_MODULES.map(({ id, label, description }) => {
        const on = selected.includes(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((m) => m !== id) : [...selected, id])}
            className={`press surface rounded-xl border p-3 text-left ${on ? "border-dhaba-accent/60" : "border-transparent"}`}
          >
            <span className="flex items-center gap-2 text-sm font-bold text-dhaba-text">
              {label}{on && <FaCheckCircle className="ml-auto text-dhaba-accent" />}
            </span>
            <span className="text-xs text-dhaba-muted">{description}</span>
          </button>
        );
      })}
    </div>
  </div>
);

export default ModulePicker;
