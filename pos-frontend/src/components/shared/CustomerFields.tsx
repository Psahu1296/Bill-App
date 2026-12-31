import React, { useEffect, useRef, useState } from "react";
import { Command } from "cmdk";
import { searchCustomerProfiles } from "../../https";
import type { CustomerProfile } from "../../types";
import { FaExclamationTriangle } from "react-icons/fa";
import { MdAccountBalanceWallet } from "react-icons/md";
import { Field, inputClass } from "../ui";
import { rupees } from "../../utils/money";

const FIELD = `${inputClass} disabled:cursor-not-allowed disabled:opacity-60`;

export interface CustomerValue {
  name: string;
  phone: string;
}

interface Props {
  value: CustomerValue;
  onChange: (val: CustomerValue) => void;
  disabled?: boolean;
}

const CustomerFields: React.FC<Props> = ({ value, onChange, disabled = false }) => {
  const [open, setOpen]           = useState(false);
  const [results, setResults]     = useState<CustomerProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [phoneWarning, setPhoneWarning] = useState<string | null>(null);

  const containerRef     = useRef<HTMLDivElement>(null);
  const nameDebounceRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phoneDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Phone that was autofilled from a dropdown selection — mismatch check skips this
  const autofillPhoneRef = useRef<string>("");
  const justSelectedRef  = useRef(false);

  // ── Name search (debounced) ───────────────────────────────────────────────
  useEffect(() => {
    if (justSelectedRef.current) {
      justSelectedRef.current = false;
      return;
    }
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);

    const q = value.name.trim();
    if (q.length < 2) { setResults([]); setOpen(false); return; }

    nameDebounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchCustomerProfiles({ name: q });
        const data: CustomerProfile[] = res.data?.data ?? [];
        setResults(data);
        setOpen(data.length > 0);
      } catch {
        setResults([]);
        setOpen(false);
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => { if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current); };
  }, [value.name]);

  // ── Phone mismatch check (debounced, 10 digits only) ─────────────────────
  useEffect(() => {
    if (phoneDebounceRef.current) clearTimeout(phoneDebounceRef.current);
    const p = value.phone.trim();

    // Only check complete phone numbers that weren't autofilled from a selection
    if (p.length !== 10 || p === autofillPhoneRef.current) {
      setPhoneWarning(null);
      return;
    }

    phoneDebounceRef.current = setTimeout(async () => {
      try {
        const res = await searchCustomerProfiles({ phone: p });
        const found: CustomerProfile | undefined = res.data?.data?.[0];
        if (found && found.name.toLowerCase() !== value.name.trim().toLowerCase()) {
          setPhoneWarning(`This number is already linked to ${found.name}`);
        } else {
          setPhoneWarning(null);
        }
      } catch {
        setPhoneWarning(null);
      }
    }, 500);

    return () => { if (phoneDebounceRef.current) clearTimeout(phoneDebounceRef.current); };
  }, [value.phone, value.name]);

  // ── Click outside to close dropdown ──────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = (c: CustomerProfile) => {
    justSelectedRef.current = true;
    autofillPhoneRef.current = c.phone;
    setPhoneWarning(null);
    onChange({ name: c.name, phone: c.phone });
    setOpen(false);
    setResults([]);
  };

  const handleNameChange = (name: string) => {
    // Typing in name after a selection → clear autofill ref so phone re-validates
    if (name !== value.name) autofillPhoneRef.current = "";
    onChange({ ...value, name });
  };

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 10);
    // Manual phone edit → clear autofill ref
    if (digits !== autofillPhoneRef.current) autofillPhoneRef.current = "";
    onChange({ ...value, phone: digits });
  };

  return (
    <div ref={containerRef} className="space-y-3">
      <Command shouldFilter={false} className="relative">
        <Field label="Name" hint={searching ? "Searching…" : undefined}>
          <input
            value={value.name}
            onChange={(e) => handleNameChange(e.target.value)}
            onFocus={() => { if (results.length > 0) setOpen(true); }}
            disabled={disabled}
            autoComplete="off"
            className={FIELD}
          />
        </Field>

        {open && !disabled && (
          <div className="menu-pop panel absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl">
            <Command.List className="max-h-52 overflow-y-auto p-1.5">
              <Command.Empty className="px-3 py-3 text-center text-xs text-dhaba-muted">
                No customers found
              </Command.Empty>
              {results.map((c) => (
                <Command.Item
                  key={c.phone}
                  value={c.name}
                  onSelect={() => handleSelect(c)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-dhaba-surface-hover data-[selected=true]:bg-dhaba-accent/10"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold leading-tight text-dhaba-text">{c.name}</p>
                    <p className="mt-0.5 text-xs text-dhaba-muted">{c.phone}</p>
                  </div>
                  {c.balanceDue > 0 && (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-dhaba-danger/10 px-2 py-0.5 text-xs font-bold text-dhaba-danger-text">
                      <MdAccountBalanceWallet />
                      {rupees(c.balanceDue)}
                    </span>
                  )}
                </Command.Item>
              ))}
            </Command.List>
          </div>
        )}
      </Command>

      <Field
        label="Phone"
        hint={phoneWarning && (
          <span className="flex items-center gap-1.5 font-semibold text-dhaba-warning">
            <FaExclamationTriangle className="shrink-0" />
            {phoneWarning}
          </span>
        )}
      >
        <input
          type="tel"
          value={value.phone}
          onChange={(e) => handlePhoneChange(e.target.value)}
          disabled={disabled}
          maxLength={10}
          className={FIELD}
        />
      </Field>
    </div>
  );
};

export default CustomerFields;
