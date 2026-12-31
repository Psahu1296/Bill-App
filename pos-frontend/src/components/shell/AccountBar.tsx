import React from "react";
import { DropdownMenu } from "radix-ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { FaCog, FaCopy, FaSignOutAlt, FaSyncAlt } from "react-icons/fa";
import { MdWifi, MdWifiOff } from "react-icons/md";
import { getOnlineOrdersStatus, logout, setOnlineOrdersStatus } from "../../https";
import { useReminderContext } from "../../context/ReminderContext";
import { useAppDispatch } from "../../redux/hooks";
import { removeUser } from "../../redux/slices/userSlice";
import type { RootState } from "../../redux/store";
import ReminderBell from "../shared/ReminderBell";
import { useConfirm } from "../ui";
import { SETTINGS } from "./nav";
import { QK } from "../../constants/queryKeys";

const API_URL = import.meta.env.VITE_BACKEND_URL || "https://api-prod.sahudhaba.in";
const CUSTOMER_URL = import.meta.env.VITE_CUSTOMER_APP_URL as string | undefined;
const customerLink = CUSTOMER_URL ? `${CUSTOMER_URL}/?api=${API_URL}` : API_URL;

const itemClass = "flex h-10 cursor-pointer select-none items-center gap-3 rounded-lg px-3 text-sm font-semibold text-dhaba-text outline-none data-[highlighted]:bg-dhaba-surface-hover";

/** Foot of the menu: online orders switch, reminders and the signed-in person. */
const AccountBar: React.FC<{ collapsed: boolean }> = ({ collapsed }) => {
  const user = useSelector((state: RootState) => state.user);
  const isAdmin = user.role === "Admin";
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { reminders, dismiss, acknowledge } = useReminderContext();

  const { data: online } = useQuery({
    queryKey: [QK.settings, "online-orders"],
    queryFn: () => getOnlineOrdersStatus().then((r) => r.data.data),
    staleTime: 30_000,
    enabled: isAdmin,
  });
  const isOnline: boolean = online?.isOnline ?? true;

  const toggle = useMutation({
    mutationFn: (next: boolean) => setOnlineOrdersStatus(next).then((r) => r.data.data),
    onSuccess: (data) => queryClient.setQueryData([QK.settings, "online-orders"], data),
    onError: () => { enqueueSnackbar("Could not change online orders. Try again.", { variant: "error" }); },
  });

  const askToggle = async () => {
    const yes = await confirm(isOnline
      ? { title: "Turn off online orders?", message: "Customers will see that you are closed and can't place orders until you turn this back on.", confirmLabel: "Turn off", danger: true }
      : { title: "Turn on online orders?", message: "Customers will be able to see the menu and order online again.", confirmLabel: "Turn on" });
    if (yes) toggle.mutate(!isOnline);
  };

  const signOut = useMutation({
    mutationFn: () => logout(),
    // Leave this screen even if the server did not answer, so nobody is stuck.
    onSettled: () => { dispatch(removeUser()); navigate("/auth"); },
  });

  const copyLink = () => {
    navigator.clipboard.writeText(customerLink)
      .then(() => enqueueSnackbar("Customer link copied.", { variant: "success" }))
      .catch(() => enqueueSnackbar("Could not copy the link.", { variant: "error" }));
  };

  return (
    <div className={`shrink-0 space-y-2 border-t border-dhaba-border/50 pt-3 ${collapsed ? "flex flex-col items-center" : ""}`}>
      {isAdmin && (
        <div className={`flex gap-2 ${collapsed ? "flex-col items-center" : ""}`}>
          <button
            type="button"
            onClick={askToggle}
            disabled={toggle.isPending || !online}
            aria-label={isOnline ? "Online orders are on" : "Online orders are off"}
            title={isOnline ? "Online orders are on" : "Online orders are off"}
            className={`flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-50 ${collapsed ? "w-10" : "flex-1"} ${isOnline ? "border-dhaba-success/40 text-dhaba-success hover:bg-dhaba-success/10" : "border-dhaba-danger/40 text-red-300 hover:bg-dhaba-danger/10"}`}
          >
            {isOnline ? <MdWifi className="text-lg" /> : <MdWifiOff className="text-lg" />}
            {!collapsed && (isOnline ? "Online on" : "Online off")}
          </button>
          <ReminderBell reminders={reminders} onDismiss={dismiss} onAcknowledge={acknowledge} />
        </div>
      )}
      <div className={`flex items-center gap-2 ${collapsed ? "flex-col" : ""}`}>
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger aria-label="Account" className={`flex items-center gap-3 rounded-xl p-1.5 text-left outline-none hover:bg-dhaba-surface-hover focus-visible:ring-2 focus-visible:ring-dhaba-accent ${collapsed ? "" : "min-w-0 flex-1"}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-warm text-sm font-extrabold text-dhaba-bg">{user.name?.charAt(0) || "U"}</span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-dhaba-text">{user.name}</span>
                <span className="block text-xs text-dhaba-muted">{user.role}</span>
              </span>
            )}
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content side="top" align="start" sideOffset={8} className="menu-pop panel z-[60] min-w-[200px] rounded-xl p-1.5">
              {isAdmin && <DropdownMenu.Item onSelect={copyLink} className={itemClass}><FaCopy className="text-dhaba-muted" />Copy customer link</DropdownMenu.Item>}
              <DropdownMenu.Item onSelect={() => window.location.reload()} className={itemClass}><FaSyncAlt className="text-dhaba-muted" />Reload the app</DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => signOut.mutate()} className={itemClass}><FaSignOutAlt className="text-dhaba-muted" />Sign out</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <Link to={SETTINGS.path} aria-label="Settings" title="Settings" className="icon-btn"><FaCog /></Link>
      </div>
    </div>
  );
};

export default AccountBar;
