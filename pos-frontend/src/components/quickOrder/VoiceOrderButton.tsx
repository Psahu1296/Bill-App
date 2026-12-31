import React, { useState } from "react";
import { MdKeyboardVoice } from "react-icons/md";
import VoiceOrderDialog from "./voice/VoiceOrderDialog";
import type { Dish, DishVariant } from "../../types";

interface VoiceOrderButtonProps {
  onAddToCart: (dish: Dish, variant: DishVariant, qty: number) => void;
}

const VoiceOrderButton: React.FC<VoiceOrderButtonProps> = ({ onAddToCart }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Voice order" aria-label="Voice order" className="icon-btn text-dhaba-accent">
        <MdKeyboardVoice className="text-xl" />
      </button>

      {open && <VoiceOrderDialog onAddToCart={onAddToCart} onClose={() => setOpen(false)} />}
    </>
  );
};

export default VoiceOrderButton;
