import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import Skeleton from "../shared/Skeleton";
import { Button, Field, inputClass } from "../ui";
import { getInventoryVariants, updateExpensePresetPieceMap } from "../../https";
import { QK } from "../../constants/queryKeys";
import type { InventoryItem } from "../../types";

const DEFAULT_KEY = "_default";

interface PieceMapEditorProps {
  item: Pick<InventoryItem, "presetId" | "rawMaterial" | "variantPieceMap">;
  onDone: () => void;
}

const PieceMapEditor: React.FC<PieceMapEditorProps> = ({ item: { presetId, rawMaterial, variantPieceMap }, onDone }) => {
  const queryClient = useQueryClient();

  // Real variant names from the dishes tagged to this raw material.
  const { data: variantKeys = [], isLoading } = useQuery({
    queryKey: [QK.inventoryVariants, rawMaterial],
    queryFn: () => getInventoryVariants(rawMaterial).then((r) => r.data.data as string[]),
    staleTime: 5 * 60 * 1000,
  });
  const keys = variantKeys.length > 0 ? [...new Set([...variantKeys, DEFAULT_KEY])] : [DEFAULT_KEY];

  // Only what was typed; the rest reads from the saved map, however late the names arrive.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const valueOf = (key: string) =>
    typed[key] ?? (variantPieceMap?.[key] !== undefined ? String(variantPieceMap[key]) : "");

  const save = useMutation({
    mutationFn: () => {
      const map: Record<string, number> = {};
      for (const key of keys) {
        const n = parseFloat(valueOf(key));
        if (!isNaN(n) && n > 0) map[key] = n;
      }
      return updateExpensePresetPieceMap(presetId, Object.keys(map).length > 0 ? map : null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.inventory] });
      enqueueSnackbar("Pieces saved", { variant: "success" });
      onDone();
    },
    onError: () => enqueueSnackbar("Failed to save piece map", { variant: "error" }),
  });

  return (
    <div className="space-y-3">
      <p className="text-xs text-dhaba-muted">Pieces in one {rawMaterial} order, by size</p>
      {isLoading ? (
        <Skeleton className="h-10 rounded-lg" count={1} />
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {keys.map((key) => (
            <Field key={key} label={key === DEFAULT_KEY ? "Default (1pc)" : key}>
              <input type="number" min="0" step="1" value={valueOf(key)} onChange={(e) => setTyped((t) => ({ ...t, [key]: e.target.value }))} className={inputClass} />
            </Field>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button size="sm" loading={save.isPending} disabled={isLoading} onClick={() => save.mutate()}>Save</Button>
      </div>
    </div>
  );
};

export default PieceMapEditor;
