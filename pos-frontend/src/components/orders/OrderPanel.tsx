import React, { useRef } from "react";
import OrderDetails from "./OrderDetails";
import type { Order } from "../../types";

interface OrderPanelProps {
  order: Order | null;
  onClose: () => void;
}

const OrderPanel: React.FC<OrderPanelProps> = ({ order, onClose }) => {
  // The last order stays on screen while the panel slides out.
  const last = useRef(order);
  if (order) last.current = order;
  const shown = last.current;

  return shown ? <OrderDetails key={shown._id} order={shown} open={Boolean(order)} onClose={onClose} /> : null;
};

export default OrderPanel;
