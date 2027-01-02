import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FaFileExcel, FaFilePdf, FaHandHoldingUsd, FaPen, FaPlus, FaWhatsapp } from "react-icons/fa";
import PaymentDialog from "./PaymentDialog";
import AddDueDialog from "./AddDueDialog";
import CreditLimitDialog from "./CreditLimitDialog";
import EditCustomerDialog from "./EditCustomerDialog";
import { customerOrderColumns, ledgerColumns } from "./customerColumns";
import OrderPanel from "../orders/OrderPanel";
import LedgerBadge from "../shared/LedgerBadge";
import { Button, DataTable, Page, RowMenu, StatStrip } from "../ui";
import { useDefaultLimit } from "../../hooks/useDefaultLimit";
import { useAppSelector } from "../../redux/hooks";
import { getCustomerLedger, getOrders, searchCustomerProfiles } from "../../https";
import { exportToExcel, exportToPDF, shareViaNativeShare, shareViaWhatsAppText, type ExportPayload } from "../../utils/ledgerExport";
import { QK } from "../../constants/queryKeys";
import { dateLabel, WALK_IN_PHONE } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { CustomerLedger, CustomerProfile, Order } from "../../types";

type PopUp = "pay" | "due" | "edit" | "limit" | null;

const CustomerDetail: React.FC = () => {
  const { phone = "" } = useParams<{ phone: string }>();
  const navigate = useNavigate();
  const [popUp, setPopUp] = useState<PopUp>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const isAdmin = useAppSelector((state) => state.user.role) === "Admin";
  const defaultLimit = useDefaultLimit();
  const closePopUp = () => setPopUp(null);

  // Try to read profile from list-page cache first
  const { data: profilesRes } = useQuery({ queryKey: [QK.customerProfiles, ""], enabled: false });
  const cached = (profilesRes as { data?: { data?: CustomerProfile[] } } | undefined)?.data?.data ?? [];
  const cachedProfile = cached.find((c) => c.phone === phone);

  const { data: profileRes } = useQuery({
    queryKey: [QK.customerProfile, phone],
    queryFn: () => searchCustomerProfiles({ phone }),
    enabled: !cachedProfile && !!phone,
  });
  const profile: CustomerProfile | undefined = cachedProfile ?? (profileRes?.data?.data as CustomerProfile[] | undefined)?.[0];

  const { data: ordersRes, isLoading: ordersLoading } = useQuery({
    queryKey: [QK.customerOrders, phone],
    queryFn: () => getOrders({ customerPhone: phone }),
    enabled: !!phone,
  });

  const { data: ledgerRes } = useQuery({
    queryKey: [QK.customerLedger, phone],
    queryFn: () => getCustomerLedger(phone),
    enabled: !!phone,
  });

  const orders = [...((ordersRes?.data?.data as Order[] | undefined) ?? [])].sort(
    (a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime(),
  );
  const ledger: CustomerLedger | null = ledgerRes?.data?.data ?? null;
  const due = ledger?.balanceDue ?? profile?.balanceDue ?? 0;
  const name = profile?.name ?? ledger?.customerName ?? phone;
  const exportPayload: ExportPayload = { orders, profile, ledger, phone };
  const isWalkIn = phone === WALK_IN_PHONE;
  const ownLimit = ledger?.creditLimit ?? null;
  const limit = ownLimit ?? defaultLimit;
  const noOrders = orders.length === 0;

  const sendWhatsApp = async () => {
    setSharing(true);
    try {
      const shared = await shareViaNativeShare(exportPayload);
      if (!shared) shareViaWhatsAppText(exportPayload);
    } catch {
      shareViaWhatsAppText(exportPayload);
    } finally {
      setSharing(false);
    }
  };

  const subtitle = (
    <>
      {[!isWalkIn && phone, profile?.preferredArea].filter(Boolean).join(" · ")}
      {profile?.isLedgerOnly && <LedgerBadge />}
    </>
  );

  return (
    <Page
      title={name}
      onBack={() => navigate(-1)}
      subtitle={subtitle}
      actions={
        <div className="flex items-center gap-2">
          {due > 0 && <Button variant="primary" onClick={() => setPopUp("pay")}>Settle {rupees(due)}</Button>}
          <RowMenu
            actions={[
              { label: "Add old balance", icon: <FaPlus />, onSelect: () => setPopUp("due") },
              ...(isAdmin && !isWalkIn ? [{ label: "Credit limit", icon: <FaHandHoldingUsd />, onSelect: () => setPopUp("limit") }] : []),
              { label: "Edit", icon: <FaPen />, onSelect: () => setPopUp("edit") },
              { label: "Send on WhatsApp", icon: <FaWhatsapp />, onSelect: sendWhatsApp, disabled: noOrders || sharing },
              { label: "PDF", icon: <FaFilePdf />, onSelect: () => exportToPDF(exportPayload), disabled: noOrders },
              { label: "Excel", icon: <FaFileExcel />, onSelect: () => exportToExcel(exportPayload), disabled: noOrders },
            ]}
          />
        </div>
      }
      toolbar={
        <StatStrip stats={[
          { label: "Due", value: rupees(due), tone: due > 0 ? "bad" : "default" },
          ...(limit !== null && !isWalkIn ? [{ label: "Credit limit", value: rupees(limit) }] : []),
          { label: "Orders", value: ordersLoading ? "…" : orders.length },
          { label: "Last order", value: dateLabel(profile?.lastOrderedAt ?? orders[0]?.orderDate) },
          { label: "Customer since", value: dateLabel(profile?.createdAt ?? ledger?.lastActivity) },
        ]} />
      }
    >
      <DataTable
        label="Orders"
        rows={orders}
        columns={customerOrderColumns}
        rowKey={(order) => order._id}
        onRowClick={(order) => setSelectedId(order._id)}
        selectedKey={selectedId}
        loading={ordersLoading}
        empty="No orders"
      />

      {ledger?.transactions?.length ? (
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-dhaba-text">Ledger</h2>
          <DataTable
            label="Ledger"
            rows={ledger.transactions}
            columns={ledgerColumns}
            rowKey={(t) => `${t.timestamp}-${t.transactionType}-${t.amount}-${t.notes}`}
            empty="No entries"
          />
        </section>
      ) : null}

      <OrderPanel order={orders.find((o) => o._id === selectedId) ?? null} onClose={() => setSelectedId(null)} />
      {popUp === "pay" && <PaymentDialog phone={phone} name={name} due={due} onClose={closePopUp} />}
      {popUp === "due" && <AddDueDialog phone={phone} name={name} onClose={closePopUp} />}
      {popUp === "limit" && <CreditLimitDialog phone={phone} name={name} limit={ownLimit} defaultLimit={defaultLimit} onClose={closePopUp} />}
      {popUp === "edit" && <EditCustomerDialog phone={phone} name={profile?.name ?? ""} onClose={closePopUp} />}
    </Page>
  );
};

export default CustomerDetail;
