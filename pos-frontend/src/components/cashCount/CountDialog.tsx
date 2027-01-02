import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { Button, Dialog, Field, inputClass } from "../ui";
import { addCashCount } from "../../https";
import { QK } from "../../constants/queryKeys";
import { useSubmitKey } from "../../hooks/useSubmitKey";
import { countPayload, countProblems, EMPTY_COUNT, typedAmount, type CountForm } from "../../utils/cashCount";
import { errorMessage } from "../../utils/orderGuard";
import { rupees } from "../../utils/money";

const CountDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const submitKey = useSubmitKey();
  const [form, setForm] = useState<CountForm>(EMPTY_COUNT);
  const [tried, setTried] = useState(false);
  const problems = countProblems(form);
  const shown = tried ? problems : {};
  const paidOut = typedAmount(form.paidOut);
  const takenHome = (typedAmount(form.counted) ?? NaN) - (typedAmount(form.left) ?? NaN);

  const save = useMutation({
    mutationFn: () => {
      const payload = countPayload(form);
      return addCashCount({ ...payload, clientKey: submitKey(payload) });
    },
    onSuccess: () => {
      enqueueSnackbar("Cash count saved", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.cashCounts] });
      onClose();
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Failed to save the count."), { variant: "error" }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(problems).length === 0 && !save.isPending) save.mutate();
  };

  const input = (field: keyof CountForm, amount = true) => (
    <input
      inputMode={amount ? "decimal" : undefined}
      value={form[field]}
      onChange={(e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))}
      className={inputClass}
    />
  );

  return (
    <Dialog
      open
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      title="Count the cash"
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending}>Save count</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cash in the drawer now" error={shown.counted}>{input("counted")}</Field>
          <Field
            label="Cash staying in the drawer"
            error={shown.left}
            hint={takenHome >= 0 ? `${rupees(takenHome)} goes to the owner` : undefined}
          >
            {input("left")}
          </Field>
          <Field label="Paid out of the drawer" error={shown.paidOut} hint="Milk, vegetables, advance">{input("paidOut")}</Field>
          {paidOut ? <Field label="Paid out for" error={shown.paidOutFor} hint="Add it to Expenses too">{input("paidOutFor", false)}</Field> : null}
        </div>
        <Field label="Online total in PhonePe" error={shown.onlineReported} hint="Received since the last count. Leave empty if you can't check.">{input("onlineReported")}</Field>
        <Field label="Note">{input("note", false)}</Field>
      </form>
    </Dialog>
  );
};

export default CountDialog;
