import React from "react";

interface Option {
  id: string;
  name: string;
}

interface ChipPickerProps {
  label: string;
  options: Option[];
  isOn: (id: string, name: string) => boolean;
  onToggle: (option: Option) => void;
  empty: string;
}

/** Names to switch on and off with one tap. */
const ChipPicker: React.FC<ChipPickerProps> = ({ label, options, isOn, onToggle, empty }) => {
  if (options.length === 0) return <p className="text-sm text-dhaba-muted">{empty}</p>;

  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = isOn(option.id, option.name);
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(option)}
            className={`press h-9 rounded-xl border px-3 text-sm font-semibold ${on ? "border-dhaba-accent/40 bg-dhaba-accent/15 text-dhaba-accent" : "border-dhaba-border/60 bg-dhaba-surface text-dhaba-muted hover:text-dhaba-text"}`}
          >
            {option.name}
          </button>
        );
      })}
    </div>
  );
};

export default ChipPicker;
