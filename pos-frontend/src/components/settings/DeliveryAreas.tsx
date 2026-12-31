import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaPlus } from "react-icons/fa";
import DeliveryAreaRow from "./DeliveryAreaRow";
import { Button, EmptyState, Field, inputClass } from "../ui";
import { addDeliveryArea, getDeliveryAreas } from "../../https";
import { QK } from "../../constants/queryKeys";
import type { DeliveryArea } from "../../types";

const EMPTY_AREA = { name: "", fee: "0", min: "0" };

const DeliveryAreas: React.FC = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY_AREA);
  const [error, setError] = useState<string | null>(null);

  const { data: areas = [], isLoading } = useQuery<DeliveryArea[]>({
    queryKey: [QK.onlineConfig, "areas"],
    queryFn: () => getDeliveryAreas(true).then((r) => r.data.data),
  });

  const add = useMutation({
    mutationFn: ({ name, fee, min }: { name: string; fee: number; min: number }) => addDeliveryArea(name, fee, min),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.onlineConfig, "areas"] });
      setForm(EMPTY_AREA);
      setError(null);
    },
    onError: () => {
      setError("Failed to add area. Name may already exist.");
      enqueueSnackbar("Failed to add area.", { variant: "error" });
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (name) add.mutate({ name, fee: Number(form.fee) || 0, min: Number(form.min) || 0 });
  };

  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-bold text-dhaba-text">Delivery areas</h2>
      <form onSubmit={submit} className="surface grid items-end gap-3 rounded-xl p-4 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <Field label="Area name" error={error ?? undefined}>
          <input value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(null); }} className={inputClass} />
        </Field>
        <Field label="Delivery fee (₹)">
          <input type="number" min="0" step="1" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Minimum order (₹)">
          <input type="number" min="0" step="1" value={form.min} onChange={(e) => setForm({ ...form, min: e.target.value })} className={inputClass} />
        </Field>
        <Button type="submit" variant="primary" icon={<FaPlus />} loading={add.isPending} disabled={!form.name.trim()}>Add area</Button>
      </form>

      <div className="surface divide-y divide-dhaba-border/40 rounded-xl px-4">
        {isLoading ? (
          <p className="py-6 text-sm text-dhaba-muted">Loading…</p>
        ) : areas.length === 0 ? (
          <EmptyState title="No delivery areas yet" />
        ) : (
          areas.map((area) => <DeliveryAreaRow key={area._id} area={area} />)
        )}
      </div>
    </section>
  );
};

export default DeliveryAreas;
