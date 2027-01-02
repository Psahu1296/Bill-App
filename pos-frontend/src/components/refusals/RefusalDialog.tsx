import React, { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import ChipPicker from "../home/ChipPicker";
import QuantityStepper from "../home/QuantityStepper";
import { Button, Dialog, Field, inputClass } from "../ui";
import { addRefusal, getDishes } from "../../https";
import { QK } from "../../constants/queryKeys";
import { useSubmitKey } from "../../hooks/useSubmitKey";
import { errorMessage } from "../../utils/orderGuard";
import { REFUSAL_REASONS, refusalProblem } from "../../utils/refusals";
import type { Dish, RefusalReason } from "../../types";

const RefusalDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const dishListId = useId();
  const submitKey = useSubmitKey();
  const [reason, setReason] = useState<RefusalReason | null>(null);
  const [wanted, setWanted] = useState("");
  const [people, setPeople] = useState(1);
  const [note, setNote] = useState("");
  const problem = refusalProblem({ reason, wanted, note });

  const { data } = useQuery({ queryKey: [QK.dishes], queryFn: getDishes });
  const dishes = (data?.data?.data as Dish[] | undefined) ?? [];

  const save = useMutation({
    mutationFn: (chosen: RefusalReason) => {
      const payload = { reason: chosen, wanted: wanted.trim(), people, note: note.trim() };
      return addRefusal({ ...payload, clientKey: submitKey(payload) });
    },
    onSuccess: () => {
      enqueueSnackbar("Saved", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.refusals] });
      onClose();
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Failed to save."), { variant: "error" }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason && !problem && !save.isPending) save.mutate(reason);
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      title="Customer refused"
      footer={
        <>
          {problem && <p className="mr-auto text-xs text-dhaba-muted">{problem}</p>}
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending} disabled={problem !== null}>Save</Button>
        </>
      }
    >
      {/* Takes the focus, so a phone's keyboard stays closed: most reasons need no typing. */}
      <form id={formId} onSubmit={submit} data-autofocus tabIndex={-1} className="space-y-4 outline-none">
        <ChipPicker
          label="Reason"
          options={REFUSAL_REASONS}
          isOn={(id) => id === reason}
          onToggle={({ id }) => setReason(id as RefusalReason)}
          empty=""
        />
        <QuantityStepper value={people} label="People" onChange={setPeople} />
        <Field label="What they wanted">
          <input list={dishListId} value={wanted} onChange={(e) => setWanted(e.target.value)} className={inputClass} />
        </Field>
        <datalist id={dishListId}>{dishes.map((dish) => <option key={dish._id} value={dish.name} />)}</datalist>
        <Field label="Note">
          <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default RefusalDialog;
