import React from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { FaPlus, FaTrash } from "react-icons/fa";
import { Button, Field, inputClass } from "../ui";
import { EMPTY_VARIANT, type DishFormData } from "./dishForm.types";

const SIZES = ["Single", "Half", "Full", "Regular", "Small", "Large"];
const NOT_NEGATIVE = { value: 0, message: "≥ 0" };

const VariantFields: React.FC<{ form: UseFormReturn<DishFormData> }> = ({ form }) => {
  const { register, watch, control, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "variants" });

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-semibold text-dhaba-muted">Sizes and prices</legend>
      {fields.map((field, index) => (
        <div key={field.id} className="flex items-start gap-2">
          <div className="grid min-w-0 flex-1 grid-cols-3 gap-2">
            <Field label="Size" error={errors.variants?.[index]?.size?.message}>
              <select
                {...register(`variants.${index}.size`, {
                  required: "Required",
                  validate: (value) => watch("variants").filter((v) => v.size === value).length <= 1 || "Duplicate",
                })}
                className={inputClass}
              >
                <option value="" disabled>Select</option>
                {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Price" error={errors.variants?.[index]?.price?.message}>
              <input
                type="number"
                step="1"
                {...register(`variants.${index}.price`, { required: "Required", min: NOT_NEGATIVE, valueAsNumber: true })}
                className={inputClass}
              />
            </Field>
            <Field label="Online price" error={errors.variants?.[index]?.onlinePrice?.message}>
              <input
                type="number"
                step="1"
                {...register(`variants.${index}.onlinePrice`, { min: NOT_NEGATIVE })}
                className={inputClass}
              />
            </Field>
          </div>
          <button
            type="button"
            aria-label="Remove size"
            onClick={() => remove(index)}
            disabled={fields.length === 1}
            className="icon-btn mt-7"
          >
            <FaTrash />
          </button>
        </div>
      ))}
      <Button size="sm" variant="ghost" icon={<FaPlus />} onClick={() => append(EMPTY_VARIANT)}>Add size</Button>
    </fieldset>
  );
};

export default VariantFields;
