import React from "react";
import { createRoot } from "react-dom/client";
import BillTemplate from "../components/invoice/BillTemplate";
import type { Order } from "../types";

let clearLastPrint: (() => void) | null = null;

export function printElement(element: React.ReactElement): void {
  clearLastPrint?.(); // never let an earlier slip print again

  const container = document.createElement("div");
  container.id = "bill-print-root";
  container.style.display = "none"; // hidden in normal view; @media print overrides this
  document.body.appendChild(container);
  const root = createRoot(container);
  root.render(element);

  const clear = () => {
    window.removeEventListener("afterprint", clear);
    root.unmount();
    container.remove();
    if (clearLastPrint === clear) clearLastPrint = null;
  };
  clearLastPrint = clear;

  // Wait for React to paint, then open the print dialog. Chromium fires
  // "afterprint" before print() returns, so listen first.
  setTimeout(() => {
    if (clearLastPrint !== clear) return;
    window.addEventListener("afterprint", clear);
    window.print();
  }, 50);
}

export function printBill(order: Order): void {
  printElement(React.createElement(BillTemplate, { order }));
}
