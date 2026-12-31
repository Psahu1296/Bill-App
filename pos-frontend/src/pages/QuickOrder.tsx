import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import DishBoard, { type DishBoardHandle } from "../components/quickOrder/DishBoard";
import RoundCart from "../components/quickOrder/RoundCart";
import TablePicker from "../components/quickOrder/TablePicker";
import TokenDialog from "../components/quickOrder/TokenDialog";
import { Sheet } from "../components/ui";
import { useSendRound } from "../hooks/useSendRound";

const QuickOrder: React.FC = () => {
  const [searchParams] = useSearchParams();
  const round = useSendRound(searchParams.get("table") ?? "");
  const { cart, closeResult } = round;
  const boardRef = useRef<DishBoardHandle>(null);
  // On a phone the ticket has no room beside the dishes: it opens from the bar at the bottom.
  const [ticketOpen, setTicketOpen] = useState(false);

  useEffect(() => { document.title = "Dhaba POS | Quick Order"; }, []);

  const closeDialog = useCallback(() => {
    closeResult();
    setTicketOpen(false);
  }, [closeResult]);

  // The dialog hands focus back as it closes; the search box takes it after that.
  const hadResult = useRef(false);
  useEffect(() => {
    if (round.result) {
      hadResult.current = true;
      return;
    }
    if (!hadResult.current) return;
    hadResult.current = false;
    const id = setTimeout(() => boardRef.current?.focusSearch());
    return () => clearTimeout(id);
  }, [round.result]);

  const ticket = (
    <>
      <fieldset disabled={round.locked} className={`shrink-0 min-w-0 ${round.locked ? "opacity-60" : ""}`}>
        <TablePicker value={round.tableId} onChange={round.setTableId} />
      </fieldset>

      {round.unsure && (
        <div role="alert" className="shrink-0 rounded-xl border border-dhaba-danger/40 bg-dhaba-danger/10 p-3 text-sm text-dhaba-danger-text space-y-2">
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
    </>
  );

  return (
    <div className="h-[calc(100dvh-var(--topbar-h))] flex flex-col overflow-hidden">
      <h1 className="sr-only">New order</h1>
      <div className="flex-1 min-h-0 flex">
        <main className="flex-1 min-w-0 overflow-y-auto px-4 pb-4">
          <fieldset disabled={round.locked} className={`min-w-0 ${round.locked ? "opacity-60" : ""}`}>
            <DishBoard ref={boardRef} onAdd={cart.add} onAddCustom={cart.addCustom} countOf={cart.count} />
          </fieldset>
        </main>

        <aside className="hidden w-[360px] shrink-0 md:flex flex-col gap-3 min-h-0 border-l border-dhaba-border/20 p-4">
          {ticket}
        </aside>
      </div>

      <button
        type="button"
        onClick={() => setTicketOpen(true)}
        className={`btn-accent press m-3 flex shrink-0 items-center justify-between rounded-2xl px-5 py-3.5 text-sm md:hidden ${cart.totalQty === 0 ? "opacity-60" : ""}`}
      >
        <span>{round.unsure ? "Not sent yet" : cart.totalQty === 0 ? "Pick a table" : `${cart.totalQty} item${cart.totalQty === 1 ? "" : "s"}`}</span>
        <span>₹{cart.total}</span>
      </button>

      <Sheet open={ticketOpen && !round.result} onClose={() => setTicketOpen(false)} title="Order" busy={round.sending}>
        {/* Takes the focus, so the phone's keyboard stays closed. */}
        <div data-autofocus tabIndex={-1} className="flex h-full flex-col gap-3 outline-none">{ticket}</div>
      </Sheet>

      {round.result && <TokenDialog token={round.result.token} onClose={closeDialog} />}
    </div>
  );
};

export default QuickOrder;
