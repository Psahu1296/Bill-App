import React from "react";
import { QRCodeSVG } from "qrcode.react";
import { MERCHANT_NAME, MERCHANT_UPI_ID } from "../../constants/payment";
import { upiLink } from "../../utils/upi";

/** A code any UPI app can scan. Nothing tells us the money came, so the counter checks before taking it. */
const UpiQr: React.FC<{ amount: number; orderRef: string }> = ({ amount, orderRef }) => (
  <div className="flex flex-col items-center gap-2 text-center text-xs text-dhaba-muted">
    <div className="rounded-xl bg-white p-3">
      <QRCodeSVG value={upiLink({ upiId: MERCHANT_UPI_ID, name: MERCHANT_NAME, amount, note: `Order ${orderRef}` })} size={160} level="M" />
    </div>
    <p className="font-mono">{MERCHANT_UPI_ID}</p>
    <p className="font-semibold text-dhaba-warning">Check the money in PhonePe Business before you tap Take.</p>
  </div>
);

export default UpiQr;
