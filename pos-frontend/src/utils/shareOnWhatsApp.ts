import type { Order } from "../types";
import { extraCharge, extraChargeLabel } from "./bill";
import { isWalkIn, placeOf, variantLabel } from "./order";

function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return "91" + digits;
  if (digits.startsWith("0") && digits.length === 11) return "91" + digits.slice(1);
  return digits;
}

export function shareOnWhatsApp(order: Order): void {
  const { customerDetails, items, bills, amountPaid, paymentMethod, orderDate, _id } = order;

  const date = new Date(orderDate).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const totalSaved = items.reduce((acc, item) => {
    if (item.markedPricePerQuantity != null && item.markedPricePerQuantity > item.pricePerQuantity) {
      return acc + (item.markedPricePerQuantity - item.pricePerQuantity) * item.quantity;
    }
    return acc;
  }, 0);

  const itemLines = items
    .map((item) => {
      const variant = variantLabel(item.variantSize);
      const size = variant ? ` (${variant})` : "";
      const hasMrp = item.markedPricePerQuantity != null && item.markedPricePerQuantity > item.pricePerQuantity;
      if (hasMrp) {
        const mrpTotal = (item.markedPricePerQuantity! * item.quantity).toFixed(2);
        return `  ${item.quantity}x ${item.name}${size}  ~\u20B9${mrpTotal}~ \u20B9${item.price.toFixed(2)}`;
      }
      return `  ${item.quantity}x ${item.name}${size}  \u20B9${item.price.toFixed(2)}`;
    })
    .join("\n");

  const extra = extraCharge(order);
  let billLines = `Subtotal:  \u20B9${(bills.total - extra).toFixed(2)}`;
  if (bills.discount) billLines += `\nDiscount:  -\u20B9${bills.discount.toFixed(2)}`;
  if (extra > 0) billLines += `\n${extraChargeLabel(order)}: \u20B9${extra.toFixed(2)}`;
  if (bills.roundOff) billLines += `\nRound Off: ${bills.roundOff > 0 ? "+" : ""}\u20B9${bills.roundOff.toFixed(2)}`;
  billLines += `\n*Total:    \u20B9${bills.totalWithTax.toFixed(2)}*`;
  if (amountPaid > 0) billLines += `\nPaid:      \u20B9${amountPaid.toFixed(2)} (${paymentMethod ?? "Cash"})`;

  const balance = Math.max(0, bills.totalWithTax - (amountPaid || 0));
  if (balance > 0) billLines += `\nBalance:   \u20B9${balance.toFixed(2)}`;

  const savingsLine = totalSaved > 0
    ? `*\uD83C\uDF89 You saved \u20B9${totalSaved.toFixed(0)} today!*`
    : null;

  const message = [
    `*\uD83C\uDF72 Sahu Family Dhaba*`,
    `Order #${_id.slice(-6).toUpperCase()} | ${date}`,
    isWalkIn(order) ? placeOf(order) : `${customerDetails.name} | ${placeOf(order)}`,
    ``,
    `*Items:*`,
    itemLines,
    ``,
    billLines,
    ...(savingsLine ? [``, savingsLine] : []),
    ``,
    `_Thank you! Come again \u2764\uFE0F_`,
  ].join("\n");

  const encoded = encodeURIComponent(message);
  // Nobody owns the walk-in number: let the sender pick the chat.
  const phone = isWalkIn(order) ? "" : customerDetails.phone?.trim();
  const url =
    phone
      ? `https://wa.me/${formatPhone(phone)}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;

  window.open(url, "_blank");
}
