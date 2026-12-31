import React from "react";
import { FaPrint } from "react-icons/fa";
import { tokenItemLabel, tokenPlace } from "./TokenSlip";
import { Button, RowMenu } from "../ui";
import { printToken } from "../../utils/printToken";
import type { KitchenToken } from "../../types";

const LATE_MINUTES = 20;

interface TokenCardProps {
  token: KitchenToken;
  now: number;
  busy: boolean;
  /** Marks a waiting token done, or puts a done one back. */
  onMove: () => void;
}

const TokenCard: React.FC<TokenCardProps> = ({ token, now, busy, onMove }) => {
  const waiting = token.status === "queued";
  const minutes = Math.max(0, Math.floor((now - new Date(token.createdAt).getTime()) / 60_000));
  const late = waiting && minutes >= LATE_MINUTES;

  return (
    <article className={`surface flex flex-col gap-3 rounded-xl p-3 ${late ? "!border-dhaba-danger" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-4xl font-extrabold tabular-nums text-dhaba-accent">{token.tokenNo}</p>
        <div className="text-right">
          <p className="text-base font-bold text-dhaba-text">{tokenPlace(token)}</p>
          {waiting && <p className={`text-sm font-semibold ${late ? "text-dhaba-danger-text" : "text-dhaba-muted"}`}>{minutes} min</p>}
        </div>
      </div>
      {token.cancelled && <p className="text-sm font-bold text-dhaba-danger-text">Order cancelled, don't cook</p>}
      <ul className={`flex-1 space-y-1 text-base font-semibold text-dhaba-text ${token.cancelled ? "line-through opacity-60" : ""}`}>
        {token.items.map((item, i) => <li key={i}>{tokenItemLabel(item)}</li>)}
      </ul>
      {token.note && <p className="rounded-lg border border-dhaba-border/60 px-2 py-1 text-sm text-dhaba-text">{token.note}</p>}
      <div className="flex items-center gap-1">
        <Button variant={waiting ? "success" : "secondary"} disabled={busy} onClick={onMove} className="flex-1">
          {waiting ? "Done" : "Undo"}
        </Button>
        {!token.cancelled && (
          <RowMenu
            label={`Actions for token ${token.tokenNo}`}
            actions={[{ label: "Print", icon: <FaPrint />, onSelect: () => printToken(token) }]}
          />
        )}
      </div>
    </article>
  );
};

export default TokenCard;
