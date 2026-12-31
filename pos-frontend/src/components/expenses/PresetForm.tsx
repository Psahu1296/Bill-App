import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { CATEGORY_TO_TYPE, PRESET_CATEGORIES } from "./constants";
import { Button, inputClass } from "../ui";
import { createExpensePreset } from "../../https";
import { errorMessage } from "../../utils/orderGuard";

interface PresetFormProps {
  prefillName?: string;
  onCreated: () => void;
  onCancel: () => void;
}

const PresetForm: React.FC<PresetFormProps> = ({ prefillName, onCreated, onCancel }) => {
  const [name, setName] = useState(prefillName ?? "");
  const [category, setCategory] = useState(PRESET_CATEGORIES[0]);
  const isStaffLinked = category === "Staff";

  const save = useMutation({
    mutationFn: () => createExpensePreset({
      name: name.trim(),
      category,
      type: isStaffLinked ? "labor_salary" : (CATEGORY_TO_TYPE[category] ?? "other"),
      isStaffLinked,
    }),
    onSuccess: () => { enqueueSnackbar("Preset added!", { variant: "success" }); onCreated(); },
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to create preset."), { variant: "error" }),
  });

  return (
    <div className="surface flex flex-wrap items-center gap-2 rounded-xl p-3">
      <input autoFocus aria-label="Preset name" placeholder="Preset name" value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} !w-auto min-w-[140px] flex-1`} />
      <select aria-label="Preset category" value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputClass} !w-auto`}>
        {PRESET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <Button size="sm" disabled={!name.trim()} loading={save.isPending} onClick={() => save.mutate()}>Save preset</Button>
      <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
    </div>
  );
};

export default PresetForm;
