import React from "react";
import { FaMinus, FaPlus } from "react-icons/fa";

interface QuantityStepperProps {
  value: number;
  unit: string;
  onChange: (next: number) => void;
}

const stepClass = "press flex h-11 w-11 items-center justify-center rounded-xl border border-dhaba-border bg-dhaba-surface-hover text-dhaba-text disabled:opacity-40";

const QuantityStepper: React.FC<QuantityStepperProps> = ({ value, unit, onChange }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-sm font-semibold text-dhaba-muted">Quantity ({unit})</span>
    <div className="flex items-center gap-3">
      <button type="button" aria-label="One less" disabled={value <= 1} onClick={() => onChange(value - 1)} className={stepClass}>
        <FaMinus className="text-xs" />
      </button>
      <span className="w-8 text-center font-display text-2xl font-bold tabular-nums text-dhaba-text">{value}</span>
      <button type="button" aria-label="One more" onClick={() => onChange(value + 1)} className={stepClass}>
        <FaPlus className="text-xs" />
      </button>
    </div>
  </div>
);

export default QuantityStepper;
