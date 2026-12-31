import React from "react";
import type { KitchenToken } from "../../types";

// "Regular" is the only size a dish like Roti has, so it says nothing to the cook.
export const tokenItemLabel = (item: KitchenToken["items"][number]) =>
  `${item.quantity} × ${item.name}${item.variantSize && item.variantSize !== "Regular" ? ` (${item.variantSize})` : ""}`;

export const tokenPlace = (token: KitchenToken) => (token.tableNo === null ? "PARCEL" : `Table ${token.tableNo}`);

/** Kitchen slip: no prices. Inline styles, as it is printed outside the app. */
const TokenSlip: React.FC<{ token: KitchenToken }> = ({ token }) => (
  <div style={{ fontFamily: "Arial, sans-serif", maxWidth: "320px", margin: "0 auto", color: "#000", background: "#fff", padding: "12px" }}>
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: "16px", fontWeight: "bold" }}>TOKEN</div>
      <div style={{ fontSize: "64px", fontWeight: "bold", lineHeight: 1.1 }}>{token.tokenNo}</div>
      <div style={{ fontSize: "24px", fontWeight: "bold" }}>{tokenPlace(token)}</div>
      <div style={{ fontSize: "13px" }}>
        {new Date(token.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
      </div>
      {token.round > 1 && <div style={{ fontSize: "14px", fontWeight: "bold" }}>Round {token.round} (add-on)</div>}
    </div>

    <hr style={{ border: "none", borderTop: "1px dashed #000", margin: "8px 0" }} />

    {token.items.map((item, i) => (
      <div key={i} style={{ fontSize: "18px", fontWeight: "bold", marginBottom: "4px" }}>{tokenItemLabel(item)}</div>
    ))}

    {token.note && (
      <div style={{ border: "2px solid #000", padding: "6px", marginTop: "8px", fontSize: "16px" }}>{token.note}</div>
    )}

    {token.createdBy && <div style={{ fontSize: "11px", marginTop: "8px" }}>{token.createdBy}</div>}
  </div>
);

export default TokenSlip;
