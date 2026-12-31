import { runExclusive } from "./runExclusive";
// Lock order: table first, then order. Never take a table lock while holding an order lock.
export const lockTable = <T>(tableId: string, task: () => Promise<T>) => runExclusive(`table:${tableId}`, task);
export const lockOrder = <T>(orderId: string, task: () => Promise<T>) => runExclusive(`order:${orderId}`, task);
