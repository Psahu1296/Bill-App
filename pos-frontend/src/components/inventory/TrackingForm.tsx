import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaTimes } from "react-icons/fa";
import { Button, Field, inputClass, Tabs } from "../ui";
import { updateInventoryConfig } from "../../https";
import { QK } from "../../constants/queryKeys";
import type { InventoryItem, TrackingMode } from "../../types";

const STOCK_UNITS = ["kg", "ltr", "pc", "cylinder", "tray", "packet", "box"];
const CONSUMPTION_UNITS = ["plates", "pc", "ltr", "days", "servings", "kg"];
const MODES: readonly { id: TrackingMode; label: string }[] = [
  { id: "order-linked", label: "By orders" },
  { id: "time-linked", label: "By days" },
];

const TrackingForm: React.FC<{ item: InventoryItem; onDone: () => void }> = ({ item, onDone }) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => ({
    trackingMode: item.trackingMode,
    stockUnit: item.stockUnit,
    consumptionUnit: item.consumptionUnit,
    aliasInput: "",
    aliases: [...(item.aliases ?? [])],
  }));
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));

  const save = useMutation({
    mutationFn: () =>
      updateInventoryConfig(item.presetId, {
        trackingMode: draft.trackingMode,
        stockUnit: draft.stockUnit,
        consumptionUnit: draft.consumptionUnit,
        stockToConsumptionFactor: item.stockToConsumptionFactor || 1,
        aliases: draft.aliases,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.inventory] });
      enqueueSnackbar("Tracking saved", { variant: "success" });
      onDone();
    },
    onError: () => enqueueSnackbar("Failed to save config", { variant: "error" }),
  });

  const addAlias = () => {
    const value = draft.aliasInput.trim().toLowerCase();
    if (value && !draft.aliases.includes(value)) set({ aliases: [...draft.aliases, value], aliasInput: "" });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Tabs label="Tracking" items={MODES} value={draft.trackingMode} onChange={(trackingMode) => set({ trackingMode })} />
        <p className="text-xs text-dhaba-muted">
          {draft.trackingMode === "time-linked" ? "Gas, cylinder: counts the days each fill lasts" : "Food: counts plates sold from orders"}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Bought in">
          <select value={draft.stockUnit} onChange={(e) => set({ stockUnit: e.target.value })} className={inputClass}>
            {STOCK_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </Field>
        {draft.trackingMode === "order-linked" && (
          <Field label="Used in">
            <select value={draft.consumptionUnit} onChange={(e) => set({ consumptionUnit: e.target.value })} className={inputClass}>
              {CONSUMPTION_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Field>
        )}
      </div>
      <div className="space-y-2">
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field label="Other names" hint="Hindi or local names matched in custom order items">
              <input
                value={draft.aliasInput}
                placeholder="e.g. anda, maachh"
                onChange={(e) => set({ aliasInput: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAlias(); } }}
                className={inputClass}
              />
            </Field>
          </div>
          <Button className="mb-5" onClick={addAlias}>Add</Button>
        </div>
        {draft.aliases.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {draft.aliases.map((alias) => (
              <button key={alias} type="button" aria-label={`Remove ${alias}`} onClick={() => set({ aliases: draft.aliases.filter((a) => a !== alias) })} className="flex h-9 items-center gap-2 rounded-lg border border-dhaba-border px-3 text-sm text-dhaba-text">
                {alias}<FaTimes className="text-dhaba-muted" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button size="sm" loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
      </div>
    </div>
  );
};

export default TrackingForm;
