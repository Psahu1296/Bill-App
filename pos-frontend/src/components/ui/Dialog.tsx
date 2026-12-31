import React from "react";
import { Dialog as RxDialog } from "radix-ui";
import { FaTimes } from "react-icons/fa";

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Buttons pinned under the scrolling body. */
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** Set false for forms: a stray click outside must not throw away what was typed. */
  closeOnOutside?: boolean;
  /** Stops every way of closing while a save is running. */
  busy?: boolean;
  /** Removes the body padding, for lists and tables that go edge to edge. */
  flush?: boolean;
}

const WIDTHS = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" } as const;

/** Messages float above the overlay; clicking one is not "clicking outside". */
const isFloatingMessage = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest("[class*='notistack'], [data-floating-message]"));

/** Focus the field marked data-autofocus, else the first field, else the panel itself. */
function focusFirstField(e: Event) {
  const panel = e.currentTarget as HTMLElement | null;
  if (!panel) return;
  const field = panel.querySelector<HTMLElement>("[data-autofocus]")
    ?? panel.querySelector<HTMLElement>("input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)");
  e.preventDefault();
  (field ?? panel).focus();
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

function Overlay({ panelClass, open, onClose, title, subtitle, footer, children, closeOnOutside = true, busy = false, flush = false }: OverlayProps & { panelClass: string }) {
  return (
    <RxDialog.Root open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
      <RxDialog.Portal>
        <RxDialog.Overlay className="overlay-fade fixed inset-0 z-50 bg-black/70" onClick={stop} />
        <RxDialog.Content
          tabIndex={-1}
          aria-describedby={undefined}
          onOpenAutoFocus={focusFirstField}
          // React sends clicks through the portal to the card that opened this.
          onClick={stop}
          onInteractOutside={(e) => {
            if (!closeOnOutside || isFloatingMessage(e.target)) e.preventDefault();
          }}
          className={`panel fixed z-50 flex flex-col outline-none ${panelClass}`}
        >
          <header className="flex shrink-0 items-center gap-3 border-b border-dhaba-border/50 px-5 py-4">
            <div className="min-w-0 flex-1">
              <RxDialog.Title className="truncate font-display text-lg font-bold text-dhaba-text">{title}</RxDialog.Title>
              {subtitle && <div className="mt-0.5 truncate text-sm text-dhaba-muted">{subtitle}</div>}
            </div>
            <RxDialog.Close disabled={busy} aria-label="Close" className="icon-btn"><FaTimes /></RxDialog.Close>
          </header>
          <div className={`min-h-0 flex-1 overflow-y-auto ${flush ? "" : "px-5 py-4"}`}>{children}</div>
          {footer && <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-dhaba-border/50 px-5 py-3">{footer}</footer>}
        </RxDialog.Content>
      </RxDialog.Portal>
    </RxDialog.Root>
  );
}

/** A pop-up in the middle of the screen: short questions and forms. */
export function Dialog({ size = "md", ...props }: OverlayProps & { size?: keyof typeof WIDTHS }) {
  return (
    <Overlay
      {...props}
      panelClass={`dialog-pop left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl ${WIDTHS[size]}`}
    />
  );
}

/** A panel that slides in from the right: details of one row, with the list still visible. Full width on a phone. */
export function Sheet({ size = "sm", ...props }: OverlayProps & { size?: "sm" | "md" }) {
  return (
    <Overlay
      {...props}
      panelClass={`sheet-slide inset-y-0 right-0 w-full border-l ${size === "sm" ? "sm:max-w-md" : "sm:max-w-xl"}`}
    />
  );
}
