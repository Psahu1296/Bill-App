import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { Dialog } from "./Dialog";
import { Button } from "./Button";

interface ConfirmOptions {
  title: string;
  message?: React.ReactNode;
  /** Says what happens, e.g. "Delete dish", never just "OK". */
  confirmLabel: string;
  danger?: boolean;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<Confirm | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [open, setOpen] = useState(false);
  const answer = useRef<((yes: boolean) => void) | null>(null);

  const confirm = useCallback<Confirm>((next) => {
    answer.current?.(false);
    setOptions(next);
    setOpen(true);
    return new Promise((resolve) => { answer.current = resolve; });
  }, []);

  const reply = (yes: boolean) => {
    setOpen(false);
    answer.current?.(yes);
    answer.current = null;
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={open}
        onClose={() => reply(false)}
        size="sm"
        title={options?.title ?? ""}
        footer={
          <>
            <Button onClick={() => reply(false)}>Cancel</Button>
            <Button data-autofocus variant={options?.danger ? "danger" : "primary"} onClick={() => reply(true)}>
              {options?.confirmLabel}
            </Button>
          </>
        }
      >
        {options?.message && <div className="text-sm leading-relaxed text-dhaba-muted">{options.message}</div>}
      </Dialog>
    </ConfirmContext.Provider>
  );
}

/** `if (await confirm({ title, confirmLabel, danger: true })) …` in place of window.confirm. */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm needs ConfirmProvider above it");
  return confirm;
}
