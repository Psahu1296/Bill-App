import React from "react";
import { Link } from "react-router-dom";
import EditLines from "./EditLines";
import { Button, inputClass } from "../ui";
import { extraCharge, extraChargeLabel } from "../../utils/bill";
import { billOfDraft, dishChanges, subtotalOf, type Draft } from "../../utils/orderEdit";
import { hasRealTable } from "../../utils/order";
import { rupees } from "../../utils/money";

interface EditTicketProps {
  draft: Draft;
  saving: boolean;
  onSetQuantity: (index: number, quantity: number) => void;
  onDiscount: (value: number) => void;
  onRoundToTen: (value: boolean) => void;
  onSave: () => void;
  onSaveAndPay: () => void;
}

const EditTicket: React.FC<EditTicketProps> = ({ draft, saving, onSetQuantity, onDiscount, onRoundToTen, onSave, onSaveAndPay }) => {
  const { saved, lines, discount, roundToTen } = draft;
  const subtotal = subtotalOf(lines);
  const bills = billOfDraft(draft);
  const extra = saved ? extraCharge(saved) : 0;
  const { added, changed } = dishChanges(draft);
  const empty = lines.length === 0;

  return (
    <fieldset disabled={saving} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      {changed && (
        <div role="status" className="shrink-0 rounded-xl border border-dhaba-warning/40 bg-dhaba-warning/10 p-3 text-sm text-dhaba-warning">
          <p className="font-bold">The kitchen does not see this change. Tell them.</p>
          {added && saved && hasRealTable(saved) && (
            <Link to={`/quick-order?table=${saved.table!._id}`} className="mt-1 inline-flex min-h-[36px] items-center font-bold underline">
              Send a new round instead
            </Link>
          )}
        </div>
      )}

      <EditLines lines={lines} onSetQuantity={onSetQuantity} />

      <div className="shrink-0 space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-dhaba-muted">Subtotal</span>
          <span className="tabular-nums text-dhaba-text">{rupees(subtotal)}</span>
        </div>
        <label className="flex items-center justify-between gap-3">
          <span className="text-dhaba-muted">Discount (₹)</span>
          <input
            type="number"
            min={0}
            max={subtotal}
            value={discount === 0 ? "" : discount}
            onChange={(e) => onDiscount(parseFloat(e.target.value) || 0)}
            placeholder="0"
            className={`${inputClass} !h-9 !w-24 text-right`}
          />
        </label>
        {extra > 0 && (
          <div className="flex justify-between">
            <span className="text-dhaba-muted">{extraChargeLabel(saved!)}</span>
            <span className="tabular-nums text-dhaba-text">{rupees(extra)}</span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <label className="flex min-h-[36px] cursor-pointer select-none items-center gap-2 text-dhaba-muted">
            <input type="checkbox" checked={roundToTen} onChange={(e) => onRoundToTen(e.target.checked)} className="h-4 w-4 accent-dhaba-accent" />
            Round off
          </label>
          {bills.roundOff !== undefined && (
            <span className="tabular-nums text-dhaba-text">{bills.roundOff > 0 ? "+" : ""}{rupees(bills.roundOff)}</span>
          )}
        </div>
        <div className="flex items-baseline justify-between border-t border-dhaba-border/40 pt-2">
          <span className="font-bold text-dhaba-text">Total</span>
          <span className="font-display text-xl font-extrabold tabular-nums text-dhaba-accent">{rupees(bills.totalWithTax)}</span>
        </div>

        {empty && <p className="text-dhaba-danger-text">An order needs at least one dish. Reject the order instead.</p>}
        <div className="flex gap-2">
          <Button onClick={onSave} disabled={empty} loading={saving}>Save</Button>
          <Button variant="primary" className="flex-1" onClick={onSaveAndPay} disabled={empty || saving}>Save and take payment</Button>
        </div>
      </div>
    </fieldset>
  );
};

export default EditTicket;
