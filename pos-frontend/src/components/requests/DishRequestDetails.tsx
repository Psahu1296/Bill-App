import React, { useState } from "react";
import { FaTrash } from "react-icons/fa";
import { DISH_STATUSES, dishStatusCfg, fmtDate } from "./RequestsHelpers";
import { useDeleteDishRequest, useUpdateDishRequest } from "./useRequests";
import { Button, Field, inputClass, useConfirm } from "../ui";
import type { DishRequest } from "../../types";

const DishRequestDetails: React.FC<{ item: DishRequest }> = ({ item }) => {
  const confirm = useConfirm();
  const [status, setStatus] = useState(item.status);
  const [adminNote, setAdminNote] = useState(item.adminNote || "");
  const update = useUpdateDishRequest();
  const remove = useDeleteDishRequest();

  const askDelete = async () => {
    const yes = await confirm({ title: `Delete request for "${item.dishName}"?`, confirmLabel: "Delete request", danger: true });
    if (yes) remove.mutate(item._id);
  };

  return (
    <div className="space-y-4">
      <div className="text-sm">
        <p className="font-bold text-dhaba-text">{item.customerName}</p>
        <p className="text-dhaba-muted">{item.customerPhone} · {fmtDate(item.createdAt)}</p>
        {item.description && <p className="mt-2 text-dhaba-text">{item.description}</p>}
      </div>
      <Field label="Status">
        <select value={status} onChange={(e) => setStatus(e.target.value as DishRequest["status"])} className={inputClass}>
          {DISH_STATUSES.map((s) => <option key={s} value={s}>{dishStatusCfg[s].label}</option>)}
        </select>
      </Field>
      <Field label="Internal note">
        <input value={adminNote} onChange={(e) => setAdminNote(e.target.value)} className={inputClass} />
      </Field>
      <div className="flex justify-between gap-2">
        <Button variant="ghost" icon={<FaTrash />} loading={remove.isPending} onClick={askDelete}>Delete</Button>
        <Button variant="primary" loading={update.isPending} onClick={() => update.mutate({ id: item._id, status, adminNote })}>Save</Button>
      </div>
    </div>
  );
};

export default DishRequestDetails;
