import React, { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { MIN_PASSWORD_LENGTH, showAccountError, type Account } from "./accounts";
import { Button, Dialog, Field, inputClass } from "../ui";
import { setAccountPassword } from "../../https";

const PasswordDialog: React.FC<{ account: Account; onClose: () => void }> = ({ account, onClose }) => {
  const formId = useId();
  const [password, setPassword] = useState("");

  const save = useMutation({
    mutationFn: setAccountPassword,
    onSuccess: () => {
      enqueueSnackbar("Password changed.", { variant: "success" });
      onClose();
    },
    onError: (error) => showAccountError(error, "Failed to change the password."),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!save.isPending) save.mutate({ id: account._id, password });
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      title="Set password"
      subtitle={account.name}
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending}>Save</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit}>
        <Field label="New password (8+ characters)">
          <input required type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default PasswordDialog;
