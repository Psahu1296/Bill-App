import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import ResultNote from "./ResultNote";
import { Button, Dialog, Field, inputClass } from "../ui";
import { axiosWrapper } from "../../https/axiosWrapper";
import { errorMessage } from "../../utils/orderGuard";

const PHRASE = "RESET";

const ResetDatabaseDialog: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const [password, setPassword] = useState("");
  const [phrase, setPhrase] = useState("");
  const ready = phrase === PHRASE && Boolean(password);

  const reset = useMutation({
    mutationFn: () => axiosWrapper.post("/api/data/reset", { confirmPhrase: phrase, password }),
    onSuccess: onDone,
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ready && !reset.isPending) reset.mutate();
  };

  return (
    <Dialog
      open
      size="sm"
      title="Clear complete database"
      onClose={onClose}
      closeOnOutside={false}
      busy={reset.isPending}
      footer={
        <>
          <Button onClick={onClose} disabled={reset.isPending}>Cancel</Button>
          <Button type="submit" form="reset-database" variant="danger" disabled={!ready} loading={reset.isPending}>Clear database</Button>
        </>
      }
    >
      <form id="reset-database" onSubmit={submit} className="space-y-4">
        <Field label="Admin password">
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
        <Field label={`Type ${PHRASE} to confirm`}>
          <input value={phrase} onChange={(e) => setPhrase(e.target.value.toUpperCase())} className={inputClass} />
        </Field>
        <ResultNote result={reset.error ? { type: "error", message: errorMessage(reset.error, "Reset failed.") } : null} />
      </form>
    </Dialog>
  );
};

export default ResetDatabaseDialog;
