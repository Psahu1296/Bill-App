import React, { useDeferredValue, useEffect, useState } from "react";
import { Command } from "cmdk";
import { Dialog as RxDialog } from "radix-ui";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { FaBolt, FaSearch, FaUserFriends } from "react-icons/fa";
import { MdTableBar } from "react-icons/md";
import { getTables, searchCustomerProfiles } from "../../https";
import { navFor, SETTINGS } from "./nav";
import type { CustomerProfile, Table } from "../../types";
import { QK } from "../../constants/queryKeys";

const MAX_CUSTOMERS = 6;
const itemClass = "flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-semibold text-dhaba-text data-[selected=true]:bg-dhaba-accent/15 data-[selected=true]:text-dhaba-accent";
const groupClass = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-dhaba-muted";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: string;
}

/** Ctrl+K: type a few letters to reach a screen, a table or a customer. */
const CommandPalette: React.FC<Props> = ({ open, onOpenChange, role }) => {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const term = useDeferredValue(text.trim());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); onOpenChange(!open); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);
  useEffect(() => { if (!open) setText(""); }, [open]);

  const { data: tablesRes } = useQuery({ queryKey: [QK.tables], queryFn: getTables, enabled: open });
  const tables: Table[] = tablesRes?.data?.data ?? [];
  const isPhone = /^\d+$/.test(term);
  const { data: customersRes } = useQuery({
    queryKey: [QK.customerSearch, term],
    queryFn: () => searchCustomerProfiles(isPhone ? { phone: term } : { name: term }),
    enabled: open && term.length >= 2,
  });
  const customers: CustomerProfile[] = term.length >= 2 ? (customersRes?.data?.data ?? []).slice(0, MAX_CUSTOMERS) : [];

  const go = (path: string) => { onOpenChange(false); navigate(path); };

  return (
    <RxDialog.Root open={open} onOpenChange={onOpenChange}>
      <RxDialog.Portal>
        <RxDialog.Overlay className="overlay-fade fixed inset-0 z-50 bg-black/70" />
        <RxDialog.Content aria-describedby={undefined} className="palette-pop panel fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl">
          <RxDialog.Title className="sr-only">Search</RxDialog.Title>
          <Command loop>
            <div className="flex items-center gap-3 border-b border-dhaba-border/50 px-4">
              <FaSearch className="text-dhaba-accent" />
              <Command.Input value={text} onValueChange={setText} placeholder="Go to a page, table or customer" className="h-14 flex-1 bg-transparent text-base text-dhaba-text outline-none placeholder:text-dhaba-muted" />
            </div>
            <Command.List className="max-h-[55vh] overflow-y-auto p-2">
              <Command.Empty className="py-8 text-center text-sm text-dhaba-muted">Nothing found.</Command.Empty>
              <Command.Group heading="Pages" className={groupClass}>
                <Command.Item value="New order quick" onSelect={() => go("/quick-order")} className={itemClass}><FaBolt />New order</Command.Item>
                {[...navFor(role).flat(), SETTINGS].map(({ path, label, icon: Icon, keywords }) => (
                  <Command.Item key={path} value={`${label} ${keywords ?? ""}`} onSelect={() => go(path)} className={itemClass}><Icon />{label}</Command.Item>
                ))}
              </Command.Group>
              {customers.length > 0 && (
                <Command.Group heading="Customers" className={groupClass}>
                  {customers.map((c) => (
                    <Command.Item key={c.phone} value={`${c.name} ${c.phone}`} onSelect={() => go(`/customers/${c.phone}`)} className={itemClass}>
                      <FaUserFriends /><span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className="text-xs text-dhaba-muted">{c.phone}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {term && (
                <Command.Group heading="Take an order for" className={groupClass}>
                  {tables.map((t) => {
                    const name = t.isVirtual ? "Parcel" : `Table ${t.tableNo}`;
                    return <Command.Item key={t._id} value={name} onSelect={() => go(`/quick-order?table=${t._id}`)} className={itemClass}><MdTableBar />{name}</Command.Item>;
                  })}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </RxDialog.Content>
      </RxDialog.Portal>
    </RxDialog.Root>
  );
};

export default CommandPalette;
