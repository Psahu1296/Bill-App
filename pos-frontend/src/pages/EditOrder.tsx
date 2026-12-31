import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";
import { enqueueSnackbar } from "notistack";
import DishBoard from "../components/quickOrder/DishBoard";
import EditTicket from "../components/orders/EditTicket";
import PayRemainingModal from "../components/orders/PayRemainingModal";
import { Button, EmptyState, Sheet } from "../components/ui";
import { useOrderEdit } from "../hooks/useOrderEdit";
import { useLeaveGuard } from "../hooks/useLeaveGuard";
import { countOf, lockReason, subtotalOf } from "../utils/orderEdit";
import { billOf } from "../utils/bill";
import { balanceOf, isPaid, isWalkIn, placeOf } from "../utils/order";
import { errorMessage } from "../utils/orderGuard";
import { rupees } from "../utils/money";
import type { Order } from "../types";

const EditOrder: React.FC = () => {
  const { orderId = "" } = useParams();
  const navigate = useNavigate();
  const edit = useOrderEdit(orderId);
  const allowLeave = useLeaveGuard(edit.dirty);
  const { draft, live } = edit;
  const { saved, lines } = draft;
  // On a phone the ticket has no room beside the dishes: it opens from the bar at the bottom.
  const [ticketOpen, setTicketOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  useEffect(() => { document.title = "Dhaba POS | Edit order"; }, []);

  const back = () => navigate(`/orders?order=${orderId}`);
  const finish = () => {
    allowLeave();
    navigate("/", { replace: true });
  };

  if (!saved) {
    return edit.failed ? (
      <EmptyState
        title={errorMessage(edit.error, "Could not load the order.")}
        action={<div className="flex gap-2"><Button onClick={back}>Back to orders</Button><Button onClick={edit.retry}>Retry</Button></div>}
      />
    ) : (
      <EmptyState title="Loading the order…" />
    );
  }

  const locked = lockReason(saved);
  if (locked) return <EmptyState title={locked} action={<Button onClick={back}>Back to the order</Button>} />;

  const onSave = () => edit.save(() => {
    enqueueSnackbar("Order updated.", { variant: "success" });
    finish();
  });

  const onSaveAndPay = () => edit.save((order: Order) => {
    setTicketOpen(false);
    if (isPaid(order)) {
      enqueueSnackbar("Order updated. Nothing is left to pay.", { variant: "success" });
      finish();
      return;
    }
    setPaying(true);
  });

  const totalQty = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = billOf(subtotalOf(lines), draft.discount, draft.roundToTen).totalWithTax;
  // The dialog follows the server, so a payment taken elsewhere shows up in it.
  const payOrder = live ?? saved;

  const ticket = (
    <EditTicket
      draft={draft}
      saving={edit.saving}
      onSetQuantity={edit.setQuantity}
      onDiscount={edit.setDiscount}
      onRoundToTen={edit.setRoundToTen}
      onSave={onSave}
      onSaveAndPay={onSaveAndPay}
    />
  );

  return (
    <div className="flex h-[calc(100dvh-var(--topbar-h))] flex-col overflow-hidden">
      <header className="flex shrink-0 items-center gap-2 px-4 py-2">
        <button type="button" onClick={back} aria-label="Back" className="icon-btn"><FaArrowLeft /></button>
        <h1 className="truncate font-display text-lg font-extrabold text-dhaba-text">Edit {placeOf(saved)}</h1>
        {!isWalkIn(saved) && <span className="truncate text-sm text-dhaba-muted">{saved.customerDetails.name}</span>}
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-y-auto px-4 pb-4">
          <fieldset disabled={edit.saving} className="min-w-0">
            <DishBoard onAdd={edit.add} onAddCustom={edit.addCustom} countOf={(dishId, size) => countOf(lines, dishId, size)} />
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
        <span>{rupees(total)}</span>
      </button>

      <Sheet open={ticketOpen} onClose={() => setTicketOpen(false)} title="Bill" busy={edit.saving}>
        {/* Takes the focus, so the phone's keyboard stays closed. */}
        <div data-autofocus tabIndex={-1} className="flex h-full flex-col outline-none">{ticket}</div>
      </Sheet>

      {paying && (
        <PayRemainingModal order={payOrder} balanceDue={balanceOf(payOrder)} onClose={() => setPaying(false)} onSuccess={finish} />
      )}
    </div>
  );
};

export default EditOrder;
