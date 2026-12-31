import React, { useEffect } from "react";
import DishesList from "../components/dishes/Dishes";

const DishesPage: React.FC = () => {
  useEffect(() => { document.title = "Dhaba POS | Dishes"; }, []);

  return (
    <div className="min-h-[calc(100dvh-var(--topbar-h))] pb-8">
      <DishesList />
    </div>
  );
};

export default DishesPage;
