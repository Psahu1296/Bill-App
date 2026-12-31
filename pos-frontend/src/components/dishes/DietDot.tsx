import React from "react";

const DIETS: Record<string, { label: string; tone: string }> = {
  veg: { label: "Veg", tone: "bg-dhaba-success" },
  "non-veg": { label: "Non-veg", tone: "bg-dhaba-danger" },
  non_veg: { label: "Non-veg", tone: "bg-dhaba-danger" },
  egg: { label: "Egg", tone: "bg-dhaba-warning" },
};

/** Old and bulk-added dishes keep veg or non-veg in the category, not the type. */
const DietDot: React.FC<{ type: string; category: string }> = ({ type, category }) => {
  const diet = DIETS[type] ?? DIETS[category];
  return diet ? <span role="img" aria-label={diet.label} title={diet.label} className={`h-2 w-2 shrink-0 rounded-full ${diet.tone}`} /> : null;
};

export default DietDot;
