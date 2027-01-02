import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { Button, Field, inputClass } from "../ui";
import { getCreditSettings, saveCreditSettings } from "../../https";
import { QK } from "../../constants/queryKeys";
import { typedAmount } from "../../utils/cashCount";
import { errorMessage } from "../../utils/orderGuard";

const asText = (limit: number | null) => (limit === null ? "" : String(limit));

const LimitForm: React.FC<{ saved: number | null }> = ({ saved }) => {
  const queryClient = useQueryClient();
  const [text, setText] = useState(asText(saved));
  const typed = typedAmount(text);
  const invalid = Number.isNaN(typed);

  const save = useMutation({
    mutationFn: () => saveCreditSettings(typed),
    onSuccess: () => {
      queryClient.setQueryData([QK.creditSettings], typed);
      enqueueSnackbar(typed === null ? "No credit limit" : "Credit limit saved", { variant: "success" });
    },
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to save."), { variant: "error" }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invalid && typed !== saved && !save.isPending) save.mutate();
  };

  return (
    <form onSubmit={submit} className="surface space-y-4 rounded-xl p-4">
      <Field label="Most a customer may owe" error={invalid ? "Enter an amount" : undefined} hint="Empty means no limit.">
        <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
      </Field>
      <ul className="list-disc space-y-1 pl-5 text-sm text-dhaba-muted">
        <li>Staff can't give credit past this. An admin can.</li>
        <li>Staff can't let a walk-in pay later without a name and phone number.</li>
        <li>A customer can have a limit of their own, set on the customer's page.</li>
      </ul>
      <Button type="submit" variant="primary" loading={save.isPending} disabled={invalid || typed === saved}>Save</Button>
    </form>
  );
};

const CreditSection: React.FC = () => {
  const { data, isPending, error } = useQuery({
    queryKey: [QK.creditSettings],
    queryFn: () => getCreditSettings().then((r) => r.data.data.defaultLimit as number | null),
  });

  return (
    <div className="max-w-md">
      {error ? <p role="alert" className="text-sm font-bold text-dhaba-danger-text">{errorMessage(error, "Failed to load.")}</p>
        : isPending ? <p className="text-sm text-dhaba-muted">Loading…</p>
        : <LimitForm key={asText(data)} saved={data} />}
    </div>
  );
};

export default CreditSection;
