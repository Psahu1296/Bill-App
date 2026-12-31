import React, { useState } from "react";
import type { CartLine } from "../../hooks/useRoundCart";

interface Props {
  lines: CartLine[];
  total: number;
  totalQty: number;
  note: string;
  onNoteChange: (note: string) => void;
  onSetQuantity: (key: string, quantity: number) => void;
  /** Why Send is off; null when it can be pressed. */
  blockReason: string | null;
  sending: boolean;
  /** Stops edits to lines and note; Send stays usable. */
  locked: boolean;
  onSend: () => void;
}

const STEP = "h-8 min-w-8 rounded-lg bg-dhaba-surface text-dhaba-text text-sm font-bold hover:bg-dhaba-surface-hover";

const QuantityInput: React.FC<{ line: CartLine; onSetQuantity: Props["onSetQuantity"] }> = ({ line, onSetQuantity }) => {
  // What is being typed; an emptied field must not remove the line half way through.
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={`Quantity of ${line.name}`}
      value={draft ?? String(line.quantity)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "");
        const typed = Number(digits);
        setDraft(typed > 200 ? "200" : digits);
        if (typed >= 1) onSetQuantity(line.key, typed);
      }}
      onBlur={() => {
        if (draft !== null && draft !== "" && Number(draft) === 0) onSetQuantity(line.key, 0);
        setDraft(null);
      }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      className="h-8 w-12 rounded-lg glass-input text-center text-sm font-bold text-dhaba-text focus:outline-none focus:ring-1 focus:ring-dhaba-accent/50"
    />
  );
};

const RoundCart: React.FC<Props> = ({
  lines, total, totalQty, note, onNoteChange, onSetQuantity, blockReason, sending, locked, onSend,
}) => (
  <div className="flex-1 min-h-0 flex flex-col gap-3">
    <fieldset disabled={locked} className={`flex-1 min-h-0 min-w-0 flex flex-col gap-3 ${locked ? "opacity-60" : ""}`}>
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
        {lines.length === 0 && <p className="py-8 text-center text-sm text-dhaba-muted">No items yet</p>}
        {lines.map((line) => (
          <div key={line.key} className="rounded-xl bg-dhaba-card border border-dhaba-border/40 p-2 space-y-1.5">
            <div className="flex justify-between gap-2 text-sm">
              <span className="min-w-0 truncate font-semibold text-dhaba-text">
                {line.name}
                {line.variantSize && <span className="ml-1 text-[11px] text-dhaba-accent">{line.variantSize}</span>}
              </span>
              <span className="shrink-0 font-bold text-dhaba-accent">₹{line.price * line.quantity}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" className={STEP} aria-label={`One less ${line.name}`} onClick={() => onSetQuantity(line.key, line.quantity - 1)}>−</button>
              <QuantityInput line={line} onSetQuantity={onSetQuantity} />
              <button type="button" className={STEP} aria-label={`One more ${line.name}`} onClick={() => onSetQuantity(line.key, line.quantity + 1)}>+</button>
              <button type="button" className={`${STEP} px-2`} aria-label={`Five more ${line.name}`} onClick={() => onSetQuantity(line.key, line.quantity + 5)}>+5</button>
            </div>
          </div>
        ))}
      </div>
      <input
        type="text"
        value={note}
        onChange={(e) => onNoteChange(e.target.value)}
        maxLength={200}
        placeholder="Note for kitchen (less spicy…)"
        aria-label="Note for kitchen"
        className="shrink-0 glass-input w-full rounded-xl px-3 py-2 text-sm text-dhaba-text placeholder-dhaba-muted focus:outline-none focus:ring-1 focus:ring-dhaba-accent/50"
      />
    </fieldset>

    <div className="shrink-0 space-y-2">
      <div className="flex justify-between text-base font-bold text-dhaba-text">
        <span>Total</span>
        <span>₹{total}</span>
      </div>
      <button
        type="button"
        onClick={onSend}
        disabled={sending || blockReason !== null}
        className="w-full py-3.5 rounded-2xl bg-gradient-warm text-dhaba-bg font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {sending ? "Sending…" : blockReason ?? `Send to kitchen · ${totalQty} item${totalQty === 1 ? "" : "s"} · ₹${total}`}
      </button>
    </div>
  </div>
);

export default RoundCart;
