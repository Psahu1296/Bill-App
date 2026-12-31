import React, { useState } from "react";
import { Popover } from "radix-ui";
import { IoCheckmarkDone, IoClose, IoNotifications, IoNotificationsOutline } from "react-icons/io5";
import { MdAccountBalanceWallet, MdPeopleAlt, MdReceiptLong } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui";
import type { ReminderItem } from "../../hooks/useReminders";
import { daysAgo, isoDay } from "../../utils/dates";
import { rupees } from "../../utils/money";

interface Props {
  reminders: ReminderItem[];
  onDismiss: (r: ReminderItem) => void;
  onAcknowledge: (r: ReminderItem) => void;
}

const ICON_MAP: Record<ReminderItem["type"], React.ReactNode> = {
  expense_reminder: <MdReceiptLong className="shrink-0 text-lg text-dhaba-accent" />,
  labor_reminder: <MdPeopleAlt className="shrink-0 text-lg text-dhaba-orange" />,
  credit_reminder: <MdAccountBalanceWallet className="shrink-0 text-lg text-dhaba-danger-text" />,
};

const NAV_MAP: Record<ReminderItem["type"], string> = {
  expense_reminder: "/expenses",
  labor_reminder: "/staff",
  credit_reminder: "/customers",
};

function formatDate(iso: string): string {
  if (iso === isoDay()) return "Today";
  if (iso === daysAgo(1)) return "Yesterday";
  return iso;
}

const ReminderBell: React.FC<Props> = ({ reminders, onDismiss, onAcknowledge }) => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const count = reminders.length;
  const label = count > 0 ? `${count} reminder${count === 1 ? "" : "s"}` : "Reminders";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={label} title={label} className="icon-btn relative">
        {count > 0 ? <IoNotifications className="text-xl text-dhaba-accent" /> : <IoNotificationsOutline className="text-xl" />}
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-dhaba-danger-text px-1 text-xs font-bold text-dhaba-bg">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="start" sideOffset={8} collisionPadding={8} className="menu-pop panel z-[60] w-80 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl">
          <p className="border-b border-dhaba-border/50 px-4 py-3 text-sm font-bold text-dhaba-text">{label}</p>
          {count === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-dhaba-muted">All clear</p>
          ) : (
            <ul className="max-h-96 divide-y divide-dhaba-border/40 overflow-y-auto">
              {reminders.map((r, i) => (
                <li key={`${r.type}-${r.date}-${i}`} className="space-y-2 px-4 py-3">
                  <div className="flex items-start gap-2">
                    {ICON_MAP[r.type]}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-dhaba-text">{r.message}</p>
                      <p className="mt-0.5 flex gap-2 text-xs text-dhaba-muted">
                        <span>{formatDate(r.date)}</span>
                        {r.type === "credit_reminder" && r.totalAmount != null && (
                          <span className="font-semibold text-dhaba-danger-text">{rupees(r.totalAmount)} due</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-1">
                    <Button size="sm" variant="ghost" className="mr-auto" onClick={() => { navigate(NAV_MAP[r.type]); setOpen(false); }}>
                      Open
                    </Button>
                    <Button size="sm" variant="ghost" icon={<IoClose />} title="Dismiss until next reminder" onClick={() => onDismiss(r)}>
                      Dismiss
                    </Button>
                    <Button size="sm" variant="success" icon={<IoCheckmarkDone />} title="Mark as handled, hidden for today" onClick={() => onAcknowledge(r)}>
                      Done
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default ReminderBell;
