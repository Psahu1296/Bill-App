import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { deleteAccount, getAccounts, register, setAccountPassword } from "../../https";
import { useAppSelector } from "../../redux/hooks";
import { getErrorMessage } from "../../utils";
import { QK } from "../../constants/queryKeys";

interface Account {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
}

const ACCOUNT_ROLES = ["Waiter", "Cashier"];
const MIN_PASSWORD_LENGTH = 8;
const EMPTY_FORM = { name: "", email: "", phone: "", password: "", role: "Waiter" };
const FIELDS = [
  { key: "name", type: "text", placeholder: "Name" },
  { key: "email", type: "email", placeholder: "Email" },
  { key: "phone", type: "tel", placeholder: "Phone" },
  { key: "password", type: "password", placeholder: "Password (8+ characters)" },
] as const;
const INPUT_CLASS = "glass-input rounded-xl px-4 py-2.5 text-dhaba-text text-sm outline-none placeholder:text-dhaba-muted/50";

const showError = (error: unknown, fallback: string) =>
  enqueueSnackbar(getErrorMessage(error, fallback), { variant: "error" });

/** Sign-in accounts for the app. Admin only; the server enforces it. */
const AccountsPanel: React.FC = () => {
  const ownId = useAppSelector(state => state.user._id);
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY_FORM);
  const [passwordFor, setPasswordFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data: accounts = [], isError } = useQuery({
    queryKey: [QK.accounts],
    queryFn: () => getAccounts().then(res => res.data.data as Account[]),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: [QK.accounts] });

  const addMutation = useMutation({
    mutationFn: register,
    onSuccess: () => {
      setForm(EMPTY_FORM);
      enqueueSnackbar("Account created.", { variant: "success" });
      return refresh();
    },
    onError: error => showError(error, "Failed to create the account."),
  });

  const passwordMutation = useMutation({
    mutationFn: setAccountPassword,
    onSuccess: () => {
      setPasswordFor(null);
      setNewPassword("");
      enqueueSnackbar("Password changed.", { variant: "success" });
    },
    onError: error => showError(error, "Failed to change the password."),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAccount,
    onSuccess: refresh,
    onError: error => showError(error, "Failed to delete the account."),
    onSettled: () => setConfirmDeleteId(null),
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addMutation.mutate(form);
  };

  const handleTogglePassword = (id: string) => {
    setNewPassword("");
    setPasswordFor(prev => prev === id ? null : id);
  };

  const handleSetPassword = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    passwordMutation.mutate({ id, password: newPassword });
  };

  const handleDelete = (id: string) => {
    if (confirmDeleteId === id) deleteMutation.mutate(id);
    else setConfirmDeleteId(id);
  };

  return (
    <div className="glass-card rounded-2xl p-6 mt-6 space-y-4">
      <h2 className="font-display text-xl font-bold text-dhaba-text">App Accounts</h2>

      {isError && <p className="text-sm text-dhaba-danger">Failed to load accounts.</p>}

      <ul className="divide-y divide-dhaba-border/30">
        {accounts.map(account => (
          <li key={account._id} className="py-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-dhaba-text">{account.name} · {account.role}</p>
                <p className="text-xs text-dhaba-muted">{account.email} {account.phone}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => handleTogglePassword(account._id)}
                  className="glass-input rounded-xl px-3 py-2 text-xs font-semibold text-dhaba-muted hover:text-dhaba-text">
                  Set password
                </button>
                {account._id !== ownId && account.role !== "Admin" && (
                  <button type="button" onClick={() => handleDelete(account._id)} disabled={deleteMutation.isPending}
                    className="glass-input rounded-xl px-3 py-2 text-xs font-semibold text-dhaba-danger disabled:opacity-50">
                    {confirmDeleteId === account._id ? "Confirm delete" : "Delete"}
                  </button>
                )}
              </div>
            </div>
            {passwordFor === account._id && (
              <form onSubmit={e => handleSetPassword(e, account._id)} className="flex gap-2">
                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)}
                  placeholder="New password (8+ characters)" minLength={MIN_PASSWORD_LENGTH} required
                  autoComplete="new-password" className={`${INPUT_CLASS} flex-1`} />
                <button type="submit" disabled={passwordMutation.isPending} className="btn-accent rounded-xl px-4 py-2 text-sm">
                  Save
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={handleAdd} className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ key, type, placeholder }) => (
          <input key={key} type={type} value={form[key]} placeholder={placeholder} required
            minLength={key === "password" ? MIN_PASSWORD_LENGTH : undefined}
            autoComplete={key === "password" ? "new-password" : "off"}
            onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
            className={INPUT_CLASS} />
        ))}
        <div className="flex gap-2">
          {ACCOUNT_ROLES.map(role => (
            <button key={role} type="button" onClick={() => setForm(prev => ({ ...prev, role }))}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold ${form.role === role ? "bg-dhaba-accent/15 text-dhaba-accent" : "glass-input text-dhaba-muted"}`}>
              {role}
            </button>
          ))}
        </div>
        <button type="submit" disabled={addMutation.isPending} className="btn-accent rounded-xl py-2.5 text-sm">
          {addMutation.isPending ? "Adding..." : "Add account"}
        </button>
      </form>
    </div>
  );
};

export default AccountsPanel;
