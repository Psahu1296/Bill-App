import React, { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaSave } from "react-icons/fa";
import AddFromMenu from "./AddFromMenu";
import CatalogSection from "./CatalogSection";
import { nameKey, type CatalogEntry } from "./catalog";
import { Button } from "../ui";
import { bulkAddDishes, getSavedDishCatalog, saveCurrentDishesAsCatalog, patchDishCatalog } from "../../https";
import { DEFAULT_DISH_CATALOG } from "../../data/defaultDishCatalog";
import { errorMessage } from "../../utils/orderGuard";
import { dateLabel } from "../../utils/order";
import { QK } from "../../constants/queryKeys";
import type { Dish } from "../../types";

const messageOf = (res: { data: unknown }, fallback: string) => (res.data as { message?: string })?.message ?? fallback;

const DefaultDishesTab: React.FC<{ existingDishes: Dish[] }> = ({ existingDishes }) => {
  const queryClient = useQueryClient();
  const existingNames = useMemo(() => new Set(existingDishes.map((d) => nameKey(d.name))), [existingDishes]);

  const { data: savedRes } = useQuery({ queryKey: [QK.dishCatalog], queryFn: getSavedDishCatalog });
  const saved = (savedRes?.data as { data?: { dishes: CatalogEntry[]; savedAt: string } })?.data;
  const savedNames = useMemo(() => new Set((saved?.dishes ?? []).map((d) => nameKey(d.name))), [saved]);
  const notSaved = existingDishes.filter((d) => !savedNames.has(nameKey(d.name)));

  const refreshList = () => queryClient.invalidateQueries({ queryKey: [QK.dishCatalog] });

  const save = useMutation({
    mutationFn: saveCurrentDishesAsCatalog,
    onSuccess: (res) => { enqueueSnackbar(messageOf(res, "Catalog saved!"), { variant: "success" }); refreshList(); },
    onError: () => enqueueSnackbar("Failed to save catalog.", { variant: "error" }),
  });

  const addToList = useMutation({
    mutationFn: (dishes: CatalogEntry[]) => patchDishCatalog({ add: dishes }),
    onSuccess: (res) => { enqueueSnackbar(messageOf(res, "Added to catalog!"), { variant: "success" }); refreshList(); },
    onError: () => enqueueSnackbar("Failed to update catalog.", { variant: "error" }),
  });

  const removeFromList = useMutation({
    mutationFn: (names: string[]) => patchDishCatalog({ remove: names }),
    onSuccess: () => { enqueueSnackbar("Removed from catalog.", { variant: "success" }); refreshList(); },
    onError: () => enqueueSnackbar("Failed to remove.", { variant: "error" }),
  });

  const importing = useMutation({
    mutationFn: (dishes: CatalogEntry[]) => bulkAddDishes(dishes),
    onSuccess: (res) => {
      enqueueSnackbar(messageOf(res, "Dishes imported!"), { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.dishes] });
      queryClient.invalidateQueries({ queryKey: [QK.popularDishes] });
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Import failed."), { variant: "error" }),
  });

  const importDishes = (dishes: CatalogEntry[], done: () => void) => importing.mutate(dishes, { onSuccess: done });

  return (
    <div className="space-y-5">
      <Button icon={<FaSave />} loading={save.isPending} disabled={existingDishes.length === 0} onClick={() => save.mutate()}>
        Save current menu
      </Button>

      {saved && notSaved.length > 0 && (
        <AddFromMenu
          dishes={notSaved}
          adding={addToList.isPending}
          onAdd={(dishes, done) => addToList.mutate(dishes, { onSuccess: done })}
        />
      )}

      {saved && (
        <CatalogSection
          title={`Saved on ${dateLabel(saved.savedAt)}`}
          dishes={saved.dishes}
          existingNames={existingNames}
          importing={importing.isPending}
          onImport={importDishes}
          onRemove={(name) => removeFromList.mutate([name])}
          removing={removeFromList.isPending}
        />
      )}

      <CatalogSection
        title="Standard menu"
        dishes={DEFAULT_DISH_CATALOG}
        existingNames={existingNames}
        importing={importing.isPending}
        onImport={importDishes}
      />
    </div>
  );
};

export default DefaultDishesTab;
