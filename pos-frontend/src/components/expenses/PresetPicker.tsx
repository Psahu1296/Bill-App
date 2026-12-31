import React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaPlus, FaTimes } from "react-icons/fa";
import PresetForm from "./PresetForm";
import { Button } from "../ui";
import { deleteExpensePreset } from "../../https";
import { QK } from "../../constants/queryKeys";
import type { ExpensePreset } from "../../types";

interface PresetPickerProps {
  presets: ExpensePreset[];
  /** Null is a custom expense. */
  selectedId: string | null;
  onSelect: (preset: ExpensePreset | null) => void;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  /** Set while the new-preset form is open; holds the name to start it with. */
  draft: { name?: string } | null;
  onDraftChange: (draft: { name?: string } | null) => void;
}

const PresetPicker: React.FC<PresetPickerProps> = ({ presets, selectedId, onSelect, editing, onEditingChange, draft, onDraftChange }) => {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: [QK.expenses, "presets"] });

  const remove = useMutation({
    mutationFn: (id: string) => deleteExpensePreset(id),
    onSuccess: (_, id) => {
      enqueueSnackbar("Preset removed.", { variant: "success" });
      refresh();
      if (selectedId === id) onSelect(null);
    },
    onError: () => enqueueSnackbar("Failed to remove preset.", { variant: "error" }),
  });

  const chip = (active: boolean) =>
    `h-9 shrink-0 whitespace-nowrap rounded-lg border px-3 text-sm font-semibold disabled:opacity-60 ${active ? "border-dhaba-accent bg-dhaba-accent/15 text-dhaba-accent" : "border-dhaba-border text-dhaba-text hover:border-dhaba-accent/50"}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-dhaba-muted">Presets</p>
        <Button size="sm" variant="ghost" onClick={() => { onEditingChange(!editing); onDraftChange(null); }}>
          {editing ? "Done" : "Edit presets"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={editing} aria-pressed={!editing && selectedId === null} onClick={() => onSelect(null)} className={chip(!editing && selectedId === null)}>
          Custom
        </button>
        {presets.map((p) => (
          editing ? (
            <button key={p._id} type="button" aria-label={`Remove preset ${p.name}`} onClick={() => remove.mutate(p._id)} className={`${chip(false)} flex items-center gap-2`}>
              {p.name}<FaTimes className="text-dhaba-danger-text" />
            </button>
          ) : (
            <button key={p._id} type="button" aria-pressed={selectedId === p._id} onClick={() => onSelect(p)} className={chip(selectedId === p._id)}>
              {p.name}
            </button>
          )
        ))}
        {editing && !draft && (
          <Button size="sm" icon={<FaPlus />} onClick={() => onDraftChange({})}>New preset</Button>
        )}
      </div>
      {draft && (
        <PresetForm
          prefillName={draft.name}
          onCreated={() => { onDraftChange(null); refresh(); }}
          onCancel={() => onDraftChange(null)}
        />
      )}
    </div>
  );
};

export default PresetPicker;
