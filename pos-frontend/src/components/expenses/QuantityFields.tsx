import React, { useId } from "react";
import { Field, inputClass } from "../ui";
import { UNIT_OPTIONS } from "./constants";

interface QuantityFieldsProps {
  quantity: string;
  unit: string;
  onChange: (patch: { quantity?: string; unit?: string }) => void;
}

const QuantityFields: React.FC<QuantityFieldsProps> = ({ quantity, unit, onChange }) => {
  const listId = useId();
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="Quantity (optional)">
        <input type="number" step="0.01" min="0" value={quantity} onChange={(e) => onChange({ quantity: e.target.value })} className={inputClass} />
      </Field>
      <div>
        <Field label="Unit (optional)">
          <input value={unit} list={listId} onChange={(e) => onChange({ unit: e.target.value })} className={inputClass} />
        </Field>
        <datalist id={listId}>
          {UNIT_OPTIONS.map((u) => <option key={u} value={u} />)}
        </datalist>
      </div>
    </div>
  );
};

export default QuantityFields;
