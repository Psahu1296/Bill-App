import React, { useState } from "react";
import { isAutoPrintOn, printToken, setAutoPrint } from "../../utils/printToken";
import { tokenItemLabel, tokenPlace } from "../kitchen/TokenSlip";
import { Button, Dialog } from "../ui";
import type { KitchenToken } from "../../types";

interface Props {
  token: KitchenToken | null;
  onClose: () => void;
}

const TokenDialog: React.FC<Props> = ({ token, onClose }) => {
  const [autoPrint, setAutoPrintState] = useState(isAutoPrintOn);

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      title={token ? "Token" : "Order saved"}
      footer={
        <>
          {token && <Button className="flex-1" onClick={() => printToken(token)}>Print slip</Button>}
          <Button data-autofocus variant="primary" className="flex-1" onClick={onClose}>Next order</Button>
        </>
      }
    >
      <div className="space-y-4 text-center">
        {token ? (
          <>
            <div>
              <p className="font-display text-8xl font-extrabold tabular-nums text-dhaba-accent">{token.tokenNo}</p>
              <p className="text-xl font-bold text-dhaba-text">{tokenPlace(token)}</p>
            </div>
            <ul className="space-y-1 text-left text-sm font-semibold text-dhaba-text">
              {token.items.map((item, i) => <li key={i}>{tokenItemLabel(item)}</li>)}
            </ul>
          </>
        ) : (
          <p className="text-base font-bold text-dhaba-text">Nothing for the kitchen.</p>
        )}

        <label className="flex min-h-[36px] items-center justify-center gap-2 text-xs text-dhaba-muted">
          <input
            type="checkbox"
            checked={autoPrint}
            onChange={(e) => { setAutoPrint(e.target.checked); setAutoPrintState(e.target.checked); }}
            className="h-4 w-4 accent-dhaba-accent"
          />
          Print automatically
        </label>
      </div>
    </Dialog>
  );
};

export default TokenDialog;
