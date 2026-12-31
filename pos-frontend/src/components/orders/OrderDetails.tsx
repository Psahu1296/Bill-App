import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaEdit, FaPrint, FaTrash, FaWhatsapp } from "react-icons/fa";
import OnlinePaymentChips from "./OnlinePaymentChips";
import OrderStatusSwitcher from "./OrderStatusSwitcher";
import OrderItems from "./OrderItems";
import OrderBill from "./OrderBill";
import PayRemainingModal from "./PayRemainingModal";
import EditOrderModal from "./EditOrderModal";
import DeleteOrderModal from "./DeleteOrderModal";
import { Button, RowMenu, Sheet, useConfirm } from "../ui";
import { REJECT_CONFIRM, useOrderActions } from "../../hooks/useOrderActions";
import { useNotifications } from "../../context/NotificationContext";
import { isOpenStatus } from "../../constants/orderStatus";
import { balanceOf, clockLabel, hasRealTable, isPaid, isWalkIn, placeOf } from "../../utils/order";
import { printBill } from "../../utils/printBill";
import { shareOnWhatsApp } from "../../utils/shareOnWhatsApp";
import type { Order, OrderStatus } from "../../types";

interface OrderDetailsProps {
  order: Order;
  open: boolean;
  onClose: () => void;
}

type PopUp = "pay" | "edit" | "delete" | null;

const OrderDetails: React.FC<OrderDetailsProps> = ({ order, open, onClose }) => {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { clearNotification } = useNotifications();
  const [popUp, setPopUp] = useState<PopUp>(null);
  const closePopUp = () => setPopUp(null);
  const { setStatus, savingStatus, remove, removing } = useOrderActions(order, {
    onDone: () => { closePopUp(); onClose(); },
    onNeedsPayment: () => setPopUp("pay"),
  });

  useEffect(() => {
    if (open) clearNotification(order._id);
  }, [open, order._id, clearNotification]);

  const changeStatus = async (next: OrderStatus) => {
    if (next === "Cancelled" && !(await confirm(REJECT_CONFIRM))) return;
    setStatus(next);
  };

  const { name, phone, guests } = order.customerDetails;
  const walkIn = isWalkIn(order);
  const isOpen = isOpenStatus(order.orderStatus);
  const completed = order.orderStatus === "Completed";
  const due = !isPaid(order) && (isOpen || completed);
  const print = () => printBill(order);

  const footer = (isOpen || completed) && (
    <>
      {isOpen && <Button onClick={() => navigate(`/orders/${order._id}/edit`)}>Edit dishes</Button>}
      {isOpen && hasRealTable(order) && (
        <Button onClick={() => navigate(`/quick-order?table=${order.table!._id}`)}>Add dishes</Button>
      )}
      {completed && <Button icon={<FaPrint />} onClick={print}>Print bill</Button>}
      {due && <Button variant="primary" onClick={() => setPopUp("pay")}>Take payment</Button>}
    </>
  );

  return (
    <>
      <Sheet
        size="md"
        open={open}
        onClose={onClose}
        title={placeOf(order)}
        subtitle={
          <>
            {walkIn ? "Walk-in" : name}
            {!walkIn && phone && <> · <a href={`tel:${phone}`} className="text-dhaba-accent hover:underline">{phone}</a></>}
            {guests > 1 && ` · ${guests} guests`}
            {` · ${clockLabel(order.orderDate)}`}
          </>
        }
        footer={footer || undefined}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 empty:hidden">
            <OnlinePaymentChips order={order} />
          </div>
          {order.deliveryAddress && <p className="text-sm text-dhaba-text">{order.deliveryAddress}</p>}
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <OrderStatusSwitcher currentStatus={order.orderStatus} savingStatus={savingStatus} onStatusChange={changeStatus} />
            </div>
            <RowMenu
              actions={[
                { label: "Edit details", icon: <FaEdit />, onSelect: () => setPopUp("edit") },
                { label: "Print bill", icon: <FaPrint />, onSelect: print },
                // A walk-in has no number to send to.
                ...(walkIn ? [] : [{ label: "Send on WhatsApp", icon: <FaWhatsapp />, onSelect: () => shareOnWhatsApp(order) }]),
                { label: "Delete order", icon: <FaTrash />, onSelect: () => setPopUp("delete"), danger: true },
              ]}
            />
          </div>
          <OrderItems items={order.items} />
          <OrderBill order={order} />
        </div>
      </Sheet>

      {popUp === "pay" && (
        <PayRemainingModal order={order} balanceDue={balanceOf(order)} onClose={closePopUp} onSuccess={closePopUp} />
      )}
      {popUp === "edit" && <EditOrderModal order={order} onClose={closePopUp} />}
      {popUp === "delete" && <DeleteOrderModal order={order} busy={removing} onConfirm={remove} onClose={closePopUp} />}
    </>
  );
};

export default OrderDetails;
