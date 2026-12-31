import React from "react";
import TokenSlip from "../components/kitchen/TokenSlip";
import { printElement } from "./printBill";
import type { KitchenToken } from "../types";

const AUTO_PRINT_KEY = "pos:autoPrintToken";

export function printToken(token: KitchenToken): void {
  printElement(React.createElement(TokenSlip, { token }));
}

export const isAutoPrintOn = (): boolean => localStorage.getItem(AUTO_PRINT_KEY) !== "0";

export const setAutoPrint = (on: boolean): void => localStorage.setItem(AUTO_PRINT_KEY, on ? "1" : "0");
