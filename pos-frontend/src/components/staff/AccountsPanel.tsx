import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FaKey, FaTrash } from "react-icons/fa";
import AddAccountDialog from "./AddAccountDialog";
import PasswordDialog from "./PasswordDialog";
import { showAccountError, type Account } from "./accounts";
import { DataTable, RowMenu, useConfirm, type Column } from "../ui";
import { deleteAccount, getAccounts } from "../../https";
import { useAppSelector } from "../../redux/hooks";
import { QK } from "../../constants/queryKeys";

const NONE: Account[] = [];

/** Sign-in accounts for the app. Admin only; the server enforces it. */
const AccountsPanel: React.FC<{ adding: boolean; onAddClose: () => void }> = ({ adding, onAddClose }) => {
  const ownId = useAppSelector((state) => state.user._id);
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [passwordFor, setPasswordFor] = useState<Account | null>(null);

  const { data: accounts = NONE, isLoading, isError } = useQuery({
    queryKey: [QK.accounts],
    queryFn: () => getAccounts().then((res) => res.data.data as Account[]),
  });

  const remove = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QK.accounts] }),
    onError: (error) => showAccountError(error, "Failed to delete the account."),
  });

  const askDelete = async (account: Account) => {
    const yes = await confirm({ title: `Delete ${account.name}'s account?`, confirmLabel: "Delete account", danger: true });
    if (yes) remove.mutate(account._id);
  };

  const columns: Column<Account>[] = [
    { id: "name", header: "Name", sortBy: (a) => a.name, cell: (a) => <span className="font-semibold text-dhaba-text">{a.name}</span> },
    { id: "role", header: "Role", width: "90px", sortBy: (a) => a.role, cell: (a) => a.role },
    { id: "email", header: "Email", width: "minmax(0,1.5fr)", desktopOnly: true, cell: (a) => a.email },
    { id: "phone", header: "Phone", desktopOnly: true, cell: (a) => a.phone },
    {
      id: "actions", header: "", width: "36px",
      cell: (a) => (
        <RowMenu
          label={`Actions for ${a.name}`}
          actions={[
            { label: "Set password", icon: <FaKey />, onSelect: () => setPasswordFor(a) },
            ...(a._id !== ownId && a.role !== "Admin"
              ? [{ label: "Delete", icon: <FaTrash />, danger: true, onSelect: () => askDelete(a) }]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      {isError ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">Failed to load accounts.</p>
      ) : (
        <DataTable label="App accounts" rows={accounts} columns={columns} rowKey={(a) => a._id} loading={isLoading} empty="No accounts" />
      )}
      {adding && <AddAccountDialog onClose={onAddClose} />}
      {passwordFor && <PasswordDialog account={passwordFor} onClose={() => setPasswordFor(null)} />}
    </>
  );
};

export default AccountsPanel;
