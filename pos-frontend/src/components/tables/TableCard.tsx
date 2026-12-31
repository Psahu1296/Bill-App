"use client";
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getAvatarName, getBgColor } from "../../utils";
import { removeCustomer, updateTable as tableStateUpdate } from "../../redux/slices/customerSlice";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateTable, deleteTable } from "../../https";
import { removeAllItems } from "../../redux/slices/cartSlice";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { enqueueSnackbar } from "notistack";
import { errorMessage } from "../../utils/orderGuard";
import { MdChair } from "react-icons/md";
import { MdQrCode2, MdDownload, MdClose, MdDeleteOutline } from "react-icons/md";
import { QRCodeCanvas } from "qrcode.react";
import { QK } from "../../constants/queryKeys";

interface TableCardProps {
  id: string;
  name: number | string;
  status: "Available" | "Booked";
  initials?: string;
  seats: number;
  orderId?: string;
  isVirtual?: boolean;
}

const TableCard: React.FC<TableCardProps> = ({ id, name, status, initials, seats, orderId, isVirtual }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isBooked = !isVirtual && status === "Booked";

  const [showQr, setShowQr] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmFree, setConfirmFree] = useState(false);
  const customerName = useAppSelector((state) => state.customer.customerName);
  const [tunnelUrl, setTunnelUrl] = useState<string | null>(null);
  const qrRef = useRef<HTMLCanvasElement | null>(null);

  // Read API URL directly from Environment
  useEffect(() => {
    const apiDomain = import.meta.env.VITE_BACKEND_URL || "https://api-prod.sahudhaba.in";
    setTunnelUrl(apiDomain);
  }, []);

  const customerBase = (import.meta.env.VITE_CUSTOMER_APP_URL as string | undefined) ?? "";
  const qrUrl = tunnelUrl
    ? `${customerBase}/?type=dine-in&table=${name}&api=${tunnelUrl}`
    : `${customerBase}/?type=dine-in&table=${name}`;

  const handleDownload = () => {
    const canvas = qrRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `table-${name}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  // With a customer filled in, a free table goes to the menu; otherwise (and to add a round) Quick Order.
  const handleClick = () => {
    if (customerName && !isBooked) {
      dispatch(tableStateUpdate({ table: { tableId: id, tableNo: name } }));
      navigate("/menu");
      return;
    }
    navigate(`/quick-order?table=${id}`);
  };

  const onChangeStatus = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isBooked && orderId) {
      setConfirmFree(true);
      return;
    }
    tableUpdateMutation.mutate({ tableId: id, status: isBooked ? "Available" : "Booked", orderId: isBooked ? null : (orderId ?? null) });
  };

  const tableUpdateMutation = useMutation({
    mutationFn: (reqData: { tableId: string; status: string; orderId: string | null }) => updateTable(reqData),
    onSuccess: () => {
      dispatch(removeCustomer());
      dispatch(removeAllItems());
      queryClient.invalidateQueries({ queryKey: [QK.tables] });
      queryClient.invalidateQueries({ queryKey: [QK.orders] });
      setConfirmFree(false);
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to update table."), { variant: "error" });
    },
  });

  const tableDeleteMutation = useMutation({
    mutationFn: () => deleteTable(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.tables] });
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to delete table."), { variant: "error" });
    },
  });

  return (
    <>
    <div
      onClick={handleClick}
      className="glass-card rounded-2xl p-5 transition-all duration-300 cursor-pointer hover:shadow-glow hover:-translate-y-1"
    >
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-display text-lg font-bold text-dhaba-text">
          {isVirtual ? "Takeaway / Parcel" : `Table ${name}`}
        </h3>
        <span className={`status-chip ${
          isBooked ? "bg-dhaba-success/15 text-dhaba-success" : "bg-dhaba-accent/15 text-dhaba-accent"
        }`}>
          {isVirtual ? "Available" : status}
        </span>
      </div>

      <div className="flex items-center justify-center py-4">
        {isVirtual ? (
          <div className="h-16 w-16 rounded-2xl flex items-center justify-center bg-amber-500/15">
            <MdQrCode2 className="text-3xl text-amber-400" />
          </div>
        ) : (
          <div
            className="h-16 w-16 rounded-2xl flex items-center justify-center text-lg font-bold text-white transition-transform hover:scale-105"
            style={{ backgroundColor: initials ? getBgColor() : "hsl(var(--dhaba-surface))" }}
          >
            {getAvatarName(initials) || "—"}
          </div>
        )}
      </div>

      <div className="flex justify-between items-center mt-4 pt-3 border-t border-dhaba-border/20">
        <div className="flex items-center gap-2 text-dhaba-muted text-sm">
          <MdChair className="text-dhaba-accent" />
          <span>{isVirtual ? "No table" : `${seats} seats`}</span>
        </div>
        {!isVirtual && (
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {confirmFree ? (
              <>
                <span className="text-xs text-dhaba-danger font-bold">Bill still open. Free?</span>
                <button
                  className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-dhaba-danger/15 text-dhaba-danger hover:bg-dhaba-danger/30 transition-colors"
                  onClick={(e) => { e.stopPropagation(); tableUpdateMutation.mutate({ tableId: id, status: "Available", orderId: null }); }}
                >
                  Yes
                </button>
                <button
                  className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-dhaba-surface text-dhaba-muted hover:text-dhaba-text transition-colors"
                  onClick={(e) => { e.stopPropagation(); setConfirmFree(false); }}
                >
                  No
                </button>
              </>
            ) : confirmDelete ? (
              <>
                <span className="text-xs text-dhaba-danger font-bold">Sure?</span>
                <button
                  className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-dhaba-danger/15 text-dhaba-danger hover:bg-dhaba-danger/30 transition-colors"
                  onClick={(e) => { e.stopPropagation(); tableDeleteMutation.mutate(); }}
                >
                  Yes
                </button>
                <button
                  className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-dhaba-surface text-dhaba-muted hover:text-dhaba-text transition-colors"
                  onClick={(e) => { e.stopPropagation(); setConfirmDelete(false); }}
                >
                  No
                </button>
              </>
            ) : (
              <>
                <button
                  className="text-xs font-bold p-1.5 rounded-xl bg-dhaba-surface text-dhaba-muted hover:text-dhaba-accent hover:bg-dhaba-accent/10 transition-colors"
                  title="Show QR code"
                  onClick={(e) => { e.stopPropagation(); setShowQr(true); }}
                >
                  <MdQrCode2 className="text-base" />
                </button>
                {!isBooked && (
                  <button
                    className="text-xs font-bold p-1.5 rounded-xl bg-dhaba-surface text-dhaba-muted hover:text-dhaba-danger hover:bg-dhaba-danger/10 transition-colors"
                    title="Delete table"
                    onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
                  >
                    <MdDeleteOutline className="text-base" />
                  </button>
                )}
                <button
                  className="text-xs font-bold px-3 py-1.5 rounded-xl bg-dhaba-accent/10 text-dhaba-accent hover:bg-dhaba-accent/20 transition-colors"
                  onClick={onChangeStatus}
                >
                  {isBooked ? "Free Up" : "Reserve"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>

    {/* ── QR Modal ── */}
    {showQr && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 "
        onClick={() => setShowQr(false)}
      >
        <div
          className="glass-card rounded-2xl p-6 w-72 flex flex-col items-center gap-4 shadow-glow"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="w-full flex items-center justify-between">
            <div>
              <p className="font-display font-bold text-dhaba-text text-base">Table {name}</p>
              <p className="text-xs text-dhaba-muted">{seats} seats · Scan to order</p>
            </div>
            <button
              onClick={() => setShowQr(false)}
              className="w-8 h-8 rounded-xl bg-dhaba-surface-hover flex items-center justify-center text-dhaba-muted hover:text-dhaba-text transition-colors"
            >
              <MdClose />
            </button>
          </div>

          {/* QR code */}
          <div className="bg-white p-3 rounded-xl">
            <QRCodeCanvas
              ref={qrRef}
              value={qrUrl}
              size={180}
              bgColor="#ffffff"
              fgColor="#1a1108"
              level="M"
              includeMargin={false}
            />
          </div>

          <p className="text-xs text-dhaba-muted text-center break-all px-1 leading-relaxed">
            {qrUrl}
          </p>

          {/* Download */}
          <button
            onClick={handleDownload}
            className="btn-primary w-full rounded-xl py-2.5 flex items-center justify-center gap-2 text-sm font-bold"
          >
            <MdDownload className="text-base" /> Download PNG
          </button>
        </div>
      </div>
    )}
    </>
  );
};

export default TableCard;
