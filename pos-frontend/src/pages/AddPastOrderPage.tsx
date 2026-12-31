import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";
import DishBoard from "../components/quickOrder/DishBoard";
import PastOrderTicket from "../components/orders/PastOrderTicket";
import { Sheet } from "../components/ui";
import { usePastOrder } from "../hooks/usePastOrder";
import { countOf } from "../utils/orderEdit";
import { rupees } from "../utils/money";

const AddPastOrderPage: React.FC = () => {
  const navigate = useNavigate();
  const order = usePastOrder();
  // On a phone the ticket has no room beside the dishes: it opens from the bar at the bottom.
  const [ticketOpen, setTicketOpen] = useState(false);

  useEffect(() => { document.title = "Dhaba POS | Past order"; }, []);

  const totalQty = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const ticket = <PastOrderTicket order={order} />;

  return (
    <div className="flex h-[calc(100dvh-var(--topbar-h))] flex-col overflow-hidden">
      <header className="flex shrink-0 items-center gap-2 px-4 py-2">
        <button type="button" onClick={() => navigate("/orders")} aria-label="Back" className="icon-btn"><FaArrowLeft /></button>
        <h1 className="truncate font-display text-lg font-extrabold text-dhaba-text">Past order</h1>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-y-auto px-4 pb-4">
          <fieldset disabled={order.isPending} className="min-w-0">
            <DishBoard onAdd={order.add} onAddCustom={order.addCustom} countOf={(dishId, size) => countOf(order.lines, dishId, size)} />
          </fieldset>
        </main>

        <aside className="hidden min-h-0 w-[360px] shrink-0 flex-col border-l border-dhaba-border/20 p-4 md:flex">
          {ticket}
        </aside>
      </div>

      <button
        type="button"
        onClick={() => setTicketOpen(true)}
        className="btn-accent press m-3 flex shrink-0 items-center justify-between rounded-2xl px-5 py-3.5 text-sm md:hidden"
      >
        <span>{totalQty} item{totalQty === 1 ? "" : "s"}</span>
        <span>{rupees(order.total)}</span>
      </button>

      <Sheet open={ticketOpen} onClose={() => setTicketOpen(false)} title="Bill" busy={order.isPending}>
        {/* Takes the focus, so the phone's keyboard stays closed. */}
        <div data-autofocus tabIndex={-1} className="flex h-full flex-col outline-none">{ticket}</div>
      </Sheet>
    </div>
  );
};

export default AddPastOrderPage;
