import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useForm } from "react-hook-form";
import VariantFields from "./VariantFields";
import { EMPTY_VARIANT, type DishFormData } from "./dishForm.types";
import { Button, Dialog, Field, inputClass } from "../ui";
import { addDish, updateDish } from "../../https";
import { errorMessage } from "../../utils/orderGuard";
import { QK } from "../../constants/queryKeys";
import type { AddDishPayload, Dish } from "../../types";

const DISH_TYPES = [{ id: "veg", label: "Veg" }, { id: "non-veg", label: "Non-veg" }];
const DISH_CATEGORIES = ["rice", "roti", "sabji", "drinks", "snacks", "other"];
const SETTINGS = [
  { id: "isAvailable", label: "Available to order" },
  { id: "isFrequent", label: "Frequently ordered" },
  { id: "isOnlineAvailable", label: "Available online" },
  { id: "excludeFromPopular", label: "Hide from popular" },
] as const;

const valuesOf = (dish: Dish | null): DishFormData => ({
  image: dish?.image || "",
  name: dish?.name || "",
  type: dish?.type || "veg",
  category: dish?.category || "sabji",
  variants: dish?.variants?.length
    ? dish.variants.map((v) => ({ size: v.size || "", price: v.price || 0, markedPrice: v.markedPrice ?? "", onlinePrice: v.onlinePrice ?? "" }))
    : [EMPTY_VARIANT],
  description: dish?.description || "",
  descriptionHi: dish?.descriptionHi || "",
  isAvailable: dish?.isAvailable ?? true,
  isFrequent: dish?.isFrequent ?? false,
  isOnlineAvailable: dish?.isOnlineAvailable ?? false,
  excludeFromPopular: dish?.excludeFromPopular ?? false,
});

const toPayload = (data: DishFormData) => ({
  ...data,
  variants: data.variants.map((v) => {
    const base = { size: v.size, price: parseFloat(String(v.price)) };
    const mp = parseFloat(String(v.markedPrice));
    const op = parseFloat(String(v.onlinePrice));
    const withMp = (!isNaN(mp) && mp > base.price) ? { ...base, markedPrice: mp } : base;
    return (!isNaN(op) && op > 0) ? { ...withMp, onlinePrice: op } : withMp;
  }),
});

interface DishFormProps {
  /** Null adds a new dish. */
  dish: Dish | null;
  onClose: () => void;
}

const DishForm: React.FC<DishFormProps> = ({ dish, onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const [defaults] = useState(() => valuesOf(dish));
  const form = useForm<DishFormData>({ defaultValues: defaults });
  const { register, handleSubmit, getValues, formState: { errors } } = form;
  const [moreOpen, setMoreOpen] = useState(
    () => Boolean(defaults.image || defaults.description || defaults.descriptionHi) || defaults.variants.some((v) => v.markedPrice !== ""),
  );

  const save = useMutation({
    mutationFn: (payload: AddDishPayload) => (dish ? updateDish(dish._id, payload) : addDish(payload)),
    onSuccess: (res) => {
      const message = (res.data as { message?: string })?.message;
      enqueueSnackbar(message || (dish ? "Dish updated!" : "Dish added successfully!"), { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.dishes] });
      onClose();
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, dish ? "Failed to update dish." : "Failed to add dish."), { variant: "error" });
    },
  });

  const submit = handleSubmit(
    (data) => { if (!save.isPending) save.mutate(toPayload(data)); },
    // An error inside the fold must be seen.
    (invalid) => { if (invalid.variants?.some?.((v) => v?.markedPrice)) setMoreOpen(true); },
  );

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      title={dish ? "Edit dish" : "Add dish"}
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending}>{dish ? "Save" : "Add dish"}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <Field label="Name" error={errors.name?.message}>
          <input {...register("name", { required: "Dish name is required" })} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select {...register("category", { required: true })} className={inputClass}>
              {DISH_CATEGORIES.map((c) => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select {...register("type", { required: true })} className={inputClass}>
              {DISH_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </Field>
        </div>

        <VariantFields form={form} />

        <div className="grid gap-x-4 sm:grid-cols-2">
          {SETTINGS.map(({ id, label }) => (
            <label key={id} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-dhaba-text">
              <input type="checkbox" {...register(id)} className="h-4 w-4 accent-dhaba-accent" />
              {label}
            </label>
          ))}
        </div>

        <details open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
          <summary className="flex h-9 cursor-pointer items-center text-sm font-semibold text-dhaba-accent">More</summary>
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              {form.watch("variants").map((variant, index) => (
                <Field
                  key={index}
                  label={`Old price${variant.size ? ` (${variant.size})` : ""}`}
                  error={errors.variants?.[index]?.markedPrice?.message}
                >
                  <input
                    type="number"
                    step="1"
                    {...register(`variants.${index}.markedPrice`, {
                      min: { value: 0, message: "≥ 0" },
                      validate: (value) =>
                        value === "" || value === undefined || value === null ||
                        Number(value) > Number(getValues(`variants.${index}.price`)) || "Must > Price",
                    })}
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
            <Field label="Image URL">
              <input {...register("image")} className={inputClass} />
            </Field>
            <Field label="Description (English)">
              <textarea rows={2} {...register("description")} className={`${inputClass} !h-auto py-2`} />
            </Field>
            <Field label="Description (Hindi)">
              <textarea rows={2} {...register("descriptionHi")} className={`${inputClass} !h-auto py-2`} />
            </Field>
          </div>
        </details>
      </form>
    </Dialog>
  );
};

export default DishForm;
