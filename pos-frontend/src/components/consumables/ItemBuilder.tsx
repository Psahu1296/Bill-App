import React, { useEffect, useState } from "react";
import { FaPlus } from "react-icons/fa";
import type { CartItem } from "./cart";
import { PAGE_TYPES, withDishPrices } from "../../constants/consumables";
import { getDishes } from "../../https";
import { rupees } from "../../utils/money";
import { Button, Field, inputClass, Tabs } from "../ui";
import ChipPicker from "../home/ChipPicker";
import QuantityStepper from "../home/QuantityStepper";
import type { ConsumableType, Dish } from "../../types";

/** Picks one item, its size and how many, and hands it to the cart. */
const ItemBuilder: React.FC<{ onAdd: (item: CartItem) => void }> = ({ onAdd }) => {
  const [types, setTypes] = useState(PAGE_TYPES);
  const [snackDishes, setSnackDishes] = useState<Dish[]>([]);
  const [type, setType] = useState<ConsumableType>("tea");
  const [qty, setQty] = useState(1);
  const [variantIdx, setVariantIdx] = useState(0);
  const [snack, setSnack] = useState<Dish | null>(null);
  const [snackVariantIdx, setSnackVariantIdx] = useState(0);

  useEffect(() => {
    getDishes()
      .then((res) => {
        const dishes: Dish[] = res.data?.data ?? [];
        setTypes((prev) => withDishPrices(prev, dishes));
        setSnackDishes(dishes.filter((d) => d.category === "snacks" && d.isAvailable));
      })
      .catch((err) => console.error("Could not load dish prices", err));
  }, []);

  const config = types.find((t) => t.id === type)!;
  const isSnack = type === "snack";
  const snackVariant = snack ? snack.variants[snackVariantIdx] ?? snack.variants[0] : null;
  const variant = isSnack
    ? { label: snack?.name ?? "", price: snackVariant?.price ?? 0 }
    : config.variants[variantIdx] ?? config.variants[0];
  const canAdd = qty >= 1 && (isSnack ? snack !== null : variant != null);

  const reset = () => {
    setQty(1);
    setVariantIdx(0);
    setSnack(null);
    setSnackVariantIdx(0);
  };

  const add = () => {
    if (!canAdd) return;
    onAdd({
      key: `${Date.now()}-${Math.random()}`,
      type,
      ...(isSnack && snack ? { itemName: snack.name } : {}),
      variantLabel: variant?.label ?? "",
      pricePerUnit: variant?.price ?? 0,
      quantity: qty,
    });
    reset();
  };

  return (
    <div className="surface space-y-3 rounded-xl p-3">
      <Tabs label="Item" items={types} value={type} onChange={(next) => { setType(next); reset(); }} />

      {isSnack ? (
        <>
          <ChipPicker
            label="Snack"
            options={snackDishes.map((d) => ({ id: d._id, name: `${d.name} ${rupees(d.variants[0]?.price)}` }))}
            isOn={(id) => snack?._id === id}
            onToggle={({ id }) => { setSnack(snackDishes.find((d) => d._id === id) ?? null); setSnackVariantIdx(0); }}
            empty={'No snack dishes found. Add dishes with category "snacks" first.'}
          />
          {snack && snack.variants.length > 1 && (
            <Field label="Size">
              <select value={snackVariantIdx} onChange={(e) => setSnackVariantIdx(Number(e.target.value))} className={inputClass}>
                {snack.variants.map((v, i) => <option key={v.size} value={i}>{v.size} {rupees(v.price)}</option>)}
              </select>
            </Field>
          )}
        </>
      ) : (
        <Tabs
          label="Size"
          items={config.variants.map((v, i) => ({ id: String(i), label: `${v.label} ${rupees(v.price)}` }))}
          value={String(config.variants[variantIdx] ? variantIdx : 0)}
          onChange={(id) => setVariantIdx(Number(id))}
        />
      )}

      <QuantityStepper value={qty} label={`Quantity (${config.unit})`} onChange={setQty} />
      <div className="flex items-center justify-end gap-3">
        {variant && variant.price > 0 && <span className="text-sm font-bold tabular-nums text-dhaba-text">{rupees(qty * variant.price)}</span>}
        <Button size="sm" icon={<FaPlus />} onClick={add} disabled={!canAdd}>Add item</Button>
      </div>
    </div>
  );
};

export default ItemBuilder;
