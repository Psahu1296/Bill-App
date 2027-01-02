import React, { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addConsumable, getAllStaff, getDishes } from "../../https";
import { enqueueSnackbar } from "notistack";
import type { ConsumableType, ConsumerType, PaymentMethod, StaffMember, Dish } from "../../types";
import { QK, refreshOrders } from "../../constants/queryKeys";
import { PAYMENT_TABS } from "../../constants/payment";
import { CONSUMERS, DEFAULT_TYPES, withDishPrices, type TypeConfig } from "../../constants/consumables";
import { rupees } from "../../utils/money";
import { Button, Dialog, Field, inputClass, Tabs } from "../ui";
import ChipPicker from "./ChipPicker";
import QuantityStepper from "./QuantityStepper";

interface QuickConsumableModalProps {
  onClose: () => void;
}

const QuickConsumableModal: React.FC<QuickConsumableModalProps> = ({ onClose }) => {
  const queryClient = useQueryClient();

  const [types,         setTypes]         = useState<TypeConfig[]>(DEFAULT_TYPES);
  const [type,          setType]          = useState<ConsumableType>("tea");
  const [consumerType,  setConsumerType]  = useState<ConsumerType>("customer");
  const [qty,           setQty]           = useState(1);
  const [variantIdx,    setVariantIdx]    = useState(0);

  // Customer fields
  const [payMethod, setPayMethod] = useState<PaymentMethod>("Cash");
  const [custName,  setCustName]  = useState("");
  const [custPhone, setCustPhone] = useState("");

  // Staff / owner
  const [allStaff,       setAllStaff]       = useState<StaffMember[]>([]);
  const [selectedStaff,  setSelectedStaff]  = useState<string[]>([]);
  const [selectedOwner,  setSelectedOwner]  = useState("");

  useEffect(() => {
    getAllStaff({ isActive: "true" })
      .then((res) => setAllStaff(res.data?.data ?? []))
      .catch(() => {});
    getDishes()
      .then((res) => {
        const dishes: Dish[] = res.data?.data ?? [];
        setTypes((prev) => withDishPrices(prev, dishes));
      })
      .catch(() => {});
  }, []);

  const selected      = types.find((t) => t.id === type)!;
  const activeVariant = selected.variants[variantIdx] ?? selected.variants[0];

  const staffList = allStaff.filter((s) => s.role !== "owner");
  const ownerList = allStaff.filter((s) => s.role === "owner");

  const handleTypeSwitch = (key: ConsumableType) => {
    setType(key);
    setVariantIdx(0);
  };

  const handleConsumerSwitch = (key: ConsumerType) => {
    setConsumerType(key);
    setSelectedStaff([]);
    setSelectedOwner("");
    setCustName("");
    setCustPhone("");
  };

  const toggleStaff = (id: string) =>
    setSelectedStaff((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  // Derive final consumer name for the payload
  const resolvedName = (() => {
    if (consumerType === "customer") return custName.trim() || "Walk-in";
    if (consumerType === "staff")
      return selectedStaff
        .map((id) => allStaff.find((s) => s._id === id)?.name ?? "")
        .filter(Boolean)
        .join(", ") || "Staff";
    return selectedOwner || "Owner";
  })();

  const canSubmit = (() => {
    if (consumerType === "staff") return selectedStaff.length > 0;
    return true; // customer & owner: name is optional (falls back to default)
  })();

  const mutation = useMutation({
    mutationFn: () =>
      addConsumable({
        type,
        quantity:     qty,
        pricePerUnit: activeVariant.price,
        consumerType,
        consumerName: resolvedName,
        consumerPhone: consumerType === "customer" ? custPhone.trim() || undefined : undefined,
        paymentMethod: consumerType === "customer" ? payMethod : undefined,
        staffIds: consumerType === "staff" ? selectedStaff : undefined,
      }),
    onSuccess: () => {
      enqueueSnackbar(`${selected.label} ×${qty} logged!`, { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.consumables] });
      refreshOrders(queryClient); // tea is part of the day's earnings
      onClose();
    },
    onError: () => enqueueSnackbar("Failed to log entry.", { variant: "error" }),
  });

  return (
    <Dialog
      open
      size="sm"
      title="Tea & Gutka"
      onClose={onClose}
      closeOnOutside={false}
      busy={mutation.isPending}
      footer={
        <>
          <p className="mr-auto text-sm text-dhaba-muted">
            Total <span className="font-display text-lg font-extrabold tabular-nums text-dhaba-text">{rupees(activeVariant.price * qty)}</span>
          </p>
          <Button variant="primary" onClick={() => mutation.mutate()} loading={mutation.isPending} disabled={!canSubmit}>Add</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Tabs label="Item" items={types} value={type} onChange={handleTypeSwitch} />
        <Tabs
          label="Size"
          items={selected.variants.map((v, i) => ({ id: String(i), label: `${v.label} ${rupees(v.price)}` }))}
          value={String(selected.variants[variantIdx] ? variantIdx : 0)}
          onChange={(id) => setVariantIdx(Number(id))}
        />
        <QuantityStepper value={qty} label={`Quantity (${selected.unit})`} onChange={setQty} />
        <Tabs label="Who had it" items={CONSUMERS} value={consumerType} onChange={handleConsumerSwitch} />

        {consumerType === "customer" && (
          <div className="space-y-3">
            <Tabs label="Payment method" items={PAYMENT_TABS} value={payMethod} onChange={setPayMethod} />
            <Field label="Name (optional)">
              <input type="text" value={custName} onChange={(e) => setCustName(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Phone (optional)">
              <input type="tel" value={custPhone} onChange={(e) => setCustPhone(e.target.value)} className={inputClass} />
            </Field>
          </div>
        )}

        {consumerType === "staff" && (
          <ChipPicker
            label="Staff"
            options={staffList.map((s) => ({ id: s._id, name: s.name }))}
            isOn={(id) => selectedStaff.includes(id)}
            onToggle={({ id }) => toggleStaff(id)}
            empty="No active staff found"
          />
        )}

        {consumerType === "owner" && (
          <ChipPicker
            label="Owner"
            options={ownerList.map((s) => ({ id: s._id, name: s.name }))}
            isOn={(_, name) => selectedOwner === name}
            onToggle={({ name }) => setSelectedOwner(selectedOwner === name ? "" : name)}
            empty="No owners in staff list"
          />
        )}
      </div>
    </Dialog>
  );
};

export default QuickConsumableModal;
