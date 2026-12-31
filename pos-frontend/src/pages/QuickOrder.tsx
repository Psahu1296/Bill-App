import React, { useCallback, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";
import DishBoard, { type DishBoardHandle } from "../components/quickOrder/DishBoard";
import RoundCart from "../components/quickOrder/RoundCart";
import TablePicker from "../components/quickOrder/TablePicker";
import TokenDialog from "../components/quickOrder/TokenDialog";
import { useSendRound } from "../hooks/useSendRound";

const QuickOrder: React.FC = () => {
  const [searchParams] = useSearchParams();
  const round = useSendRound(searchParams.get("table") ?? "");
  const { cart, closeResult } = round;
  const boardRef = useRef<DishBoardHandle>(null);

  useEffect(() => { document.title = "Dhaba POS | Quick Order"; }, []);

  const closeDialog = useCallback(() => {
    closeResult();
    boardRef.current?.focusSearch();
  }, [closeResult]);

  return (
    <div className="h-screen bg-dhaba-bg flex flex-col overflow-hidden">
      <div className="shrink-0 flex items-center gap-3 px-4 py-2 border-b border-dhaba-border/20">
        <Link to="/" aria-label="Back to home" className="p-2 rounded-xl text-dhaba-muted hover:text-dhaba-text hover:bg-dhaba-surface/60">
          <FaArrowLeft />
        </Link>
        <h1 className="font-display text-base font-bold text-dhaba-text">Quick Order</h1>
        <Link to="/tokens" className="ml-auto rounded-xl px-3 py-1.5 text-sm font-bold text-dhaba-accent hover:bg-dhaba-surface/60">
          Tokens
        </Link>
      </div>

      <div className="flex-1 min-h-0 flex">
        <main className="flex-1 min-w-0 overflow-y-auto px-4 pb-4">
          <fieldset disabled={round.locked} className={`min-w-0 ${round.locked ? "opacity-60" : ""}`}>
            <DishBoard ref={boardRef} onAdd={cart.add} onAddCustom={cart.addCustom} countOf={cart.count} />
          </fieldset>
        </main>

        <aside className="w-[360px] shrink-0 flex flex-col gap-3 min-h-0 border-l border-dhaba-border/20 p-4">
          <fieldset disabled={round.locked} className={`shrink-0 min-w-0 ${round.locked ? "opacity-60" : ""}`}>
            <TablePicker value={round.tableId} onChange={round.setTableId} />
          </fieldset>

          {round.unsure && (
            <div role="alert" className="shrink-0 rounded-xl border border-dhaba-danger/40 bg-dhaba-danger/10 p-3 text-sm text-dhaba-danger space-y-2">
              <p className="font-bold">Connection problem. Press Send again, it won't be billed twice.</p>
              <p>Before you discard, check Tokens: it may already be saved.</p>
              <button type="button" onClick={round.discard} disabled={round.sending} className="rounded-lg border border-dhaba-danger/40 px-3 py-1 text-xs font-bold">
                Discard
              </button>
            </div>
          )}

          <RoundCart
            lines={cart.lines}
            total={cart.total}
            totalQty={cart.totalQty}
            note={round.note}
            onNoteChange={round.setNote}
            onSetQuantity={cart.setQuantity}
            blockReason={round.blockReason}
            sending={round.sending}
            locked={round.locked}
            onSend={round.send}
          />
        </aside>
      </div>

      {round.result && <TokenDialog token={round.result.token} onClose={closeDialog} />}
    </div>
  );
};

export default QuickOrder;
