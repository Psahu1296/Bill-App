import React, { useEffect, useState } from "react";
import { isAutoPrintOn, printToken, setAutoPrint } from "../../utils/printToken";
import { tokenItemLabel, tokenPlace } from "../kitchen/TokenSlip";
import type { KitchenToken } from "../../types";

interface Props {
  token: KitchenToken | null;
  onClose: () => void;
}

const TokenDialog: React.FC<Props> = ({ token, onClose }) => {
  const [autoPrint, setAutoPrintState] = useState(isAutoPrintOn);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Kitchen token" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm max-h-full overflow-y-auto rounded-3xl bg-dhaba-card border border-dhaba-border/40 p-6 text-center space-y-4">
        {token ? (
          <>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-dhaba-muted">Token</p>
              <p className="text-8xl font-extrabold text-dhaba-accent">{token.tokenNo}</p>
              <p className="text-xl font-bold text-dhaba-text">{tokenPlace(token)}</p>
            </div>
            <ul className="text-left text-sm font-semibold text-dhaba-text space-y-1">
              {token.items.map((item, i) => <li key={i}>{tokenItemLabel(item)}</li>)}
            </ul>
          </>
        ) : (
          <p className="text-base font-bold text-dhaba-text">Saved. Nothing for the kitchen.</p>
        )}

        <div className="flex gap-3">
          {token && (
            <button type="button" onClick={() => printToken(token)} className="flex-1 rounded-2xl bg-dhaba-surface py-3 text-sm font-bold text-dhaba-text">
              Print slip
            </button>
          )}
          <button type="button" autoFocus onClick={onClose} className="flex-1 rounded-2xl bg-gradient-warm py-3 text-sm font-bold text-dhaba-bg">
            Next order
          </button>
        </div>

        <label className="flex items-center justify-center gap-2 text-xs text-dhaba-muted">
          <input
            type="checkbox"
            checked={autoPrint}
            onChange={(e) => { setAutoPrint(e.target.checked); setAutoPrintState(e.target.checked); }}
          />
          Print automatically
        </label>
      </div>
    </div>
  );
};

export default TokenDialog;
