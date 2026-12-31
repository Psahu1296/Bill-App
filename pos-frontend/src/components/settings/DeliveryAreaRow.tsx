import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaPen, FaTrash } from "react-icons/fa";
import { Button, Field, inputClass, RowMenu, Switch, useConfirm } from "../ui";
import { deleteDeliveryArea, toggleDeliveryArea } from "../../https";
import { QK } from "../../constants/queryKeys";
import { errorMessage } from "../../utils/orderGuard";
import { rupees } from "../../utils/money";
import type { DeliveryArea } from "../../types";

type AreaPatch = { isActive?: boolean; deliveryFee?: number; minOrderAmount?: number };

const DeliveryAreaRow: React.FC<{ area: DeliveryArea }> = ({ area }) => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  /** Null while the row is not being edited. */
  const [edit, setEdit] = useState<{ deliveryFee: string; minOrderAmount: string } | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: [QK.onlineConfig, "areas"] });
  const failed = (err: unknown) => enqueueSnackbar(errorMessage(err, "Failed to save the area."), { variant: "error" });

  const patch = useMutation({
    mutationFn: (data: AreaPatch) => toggleDeliveryArea(area._id, data),
    onSuccess: () => { refresh(); setEdit(null); },
    onError: failed,
  });
  const remove = useMutation({ mutationFn: () => deleteDeliveryArea(area._id), onSuccess: refresh, onError: failed });

  const askDelete = async () => {
    const yes = await confirm({
      title: `Delete ${area.name}?`,
      message: "This area will be permanently removed. Active delivery orders won't be affected.",
      confirmLabel: "Delete area",
      danger: true,
    });
    if (yes) remove.mutate();
  };

  return (
    <div className="py-2">
      <div className="flex items-center gap-3">
        <div className="mr-auto min-w-0">
          <p className="truncate text-sm font-bold text-dhaba-text">{area.name}</p>
          <p className="text-xs text-dhaba-muted">
            Fee {rupees(area.deliveryFee)} · Min order {area.minOrderAmount > 0 ? rupees(area.minOrderAmount) : "none"}
          </p>
        </div>
        <Switch label={`${area.name} active`} checked={area.isActive} onChange={(isActive) => patch.mutate({ isActive })} />
        <RowMenu
          actions={[
            { label: "Edit fee", icon: <FaPen />, onSelect: () => setEdit({ deliveryFee: String(area.deliveryFee), minOrderAmount: String(area.minOrderAmount) }) },
            { label: "Delete area", icon: <FaTrash />, danger: true, onSelect: askDelete },
          ]}
        />
      </div>

      {edit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            patch.mutate({ deliveryFee: Number(edit.deliveryFee) || 0, minOrderAmount: Number(edit.minOrderAmount) || 0 });
          }}
          className="grid grid-cols-2 items-end gap-3 py-2 sm:grid-cols-[1fr_1fr_auto_auto]"
        >
          <Field label="Delivery fee (₹)">
            <input type="number" min="0" step="1" value={edit.deliveryFee} onChange={(e) => setEdit({ ...edit, deliveryFee: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Minimum order (₹)">
            <input type="number" min="0" step="1" value={edit.minOrderAmount} onChange={(e) => setEdit({ ...edit, minOrderAmount: e.target.value })} className={inputClass} />
          </Field>
          <Button type="submit" variant="success" loading={patch.isPending}>Save</Button>
          <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
        </form>
      )}
    </div>
  );
};

export default DeliveryAreaRow;
