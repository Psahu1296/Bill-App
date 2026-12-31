import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { Button, Dialog, Field, inputClass } from "../ui";
import { bulkAddDishes } from "../../https";
import { errorMessage } from "../../utils/orderGuard";
import { QK } from "../../constants/queryKeys";
import type { AddDishPayload } from "../../types";

const SAMPLE = [
  {
    name: "Paneer Butter Masala",
    image: "https://images.unsplash.com/photo-1548943487-a2e4e43b4853?q=80&w=300",
    type: "main_course",
    category: "veg",
    variants: [
      { size: "Full", price: 350, markedPrice: 420 },
      { size: "Half", price: 200 },
    ],
    description: "Creamy and delicious paneer dish.",
  },
];

interface BulkAddDishModalProps {
  open: boolean;
  onClose: () => void;
}

const BulkAddDishModal: React.FC<BulkAddDishModalProps> = ({ open, onClose }) => {
  const queryClient = useQueryClient();
  const [json, setJson] = useState("");

  const bulk = useMutation({
    mutationFn: (dishes: AddDishPayload[]) => bulkAddDishes(dishes),
    onSuccess: (res) => {
      enqueueSnackbar(res.data?.message || "Dishes added successfully!", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.dishes] });
      onClose();
      setJson("");
    },
    onError: (error) => {
      console.error(error);
      enqueueSnackbar(errorMessage(error, "Failed to add dishes."), { variant: "error" });
    },
  });

  const upload = () => {
    try {
      const dishes: unknown = JSON.parse(json);
      if (!Array.isArray(dishes)) throw new Error("Input must be a JSON array of dishes.");
      bulk.mutate(dishes as AddDishPayload[]);
    } catch (error) {
      enqueueSnackbar((error as Error).message || "Invalid JSON format.", { variant: "error" });
    }
  };

  return (
    <Dialog
      open={open}
      size="lg"
      onClose={onClose}
      closeOnOutside={false}
      busy={bulk.isPending}
      title="Add many"
      footer={
        <>
          <Button onClick={() => setJson(JSON.stringify(SAMPLE, null, 2))} variant="ghost">Use sample</Button>
          <Button onClick={onClose} disabled={bulk.isPending}>Cancel</Button>
          <Button variant="primary" onClick={upload} loading={bulk.isPending} disabled={!json.trim()}>Add dishes</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Dishes as a JSON array">
          <textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            placeholder='[ { "name": "Dish Name", ... } ]'
            className={`${inputClass} !h-64 resize-none py-2 font-mono !text-xs`}
          />
        </Field>
        <ul className="space-y-1 text-xs text-dhaba-muted">
          <li>Required: <code>name</code>, <code>image</code>, <code>type</code>, <code>category</code>, <code>variants</code>.</li>
          <li><code>type</code>: starter, main_course, dessert, beverage, etc.</li>
          <li><code>category</code>: veg, non_veg, egg.</li>
          <li>A variant's optional <code>markedPrice</code> must be greater than its <code>price</code>.</li>
        </ul>
      </div>
    </Dialog>
  );
};

export default BulkAddDishModal;
