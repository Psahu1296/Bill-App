import React from "react";
import { FaMicrophone, FaRedo, FaShoppingCart, FaStop } from "react-icons/fa";
import { Button, Dialog } from "../../ui";
import VoiceRecorderPanel from "./VoiceRecorderPanel";
import VoiceReview from "./VoiceReview";
import { useVoiceRecorder } from "./useVoiceRecorder";
import { useVoiceReview } from "./useVoiceReview";
import type { Dish, DishVariant } from "../../../types";

interface VoiceOrderDialogProps {
  onAddToCart: (dish: Dish, variant: DishVariant, qty: number) => void;
  onClose: () => void;
}

const VoiceOrderDialog: React.FC<VoiceOrderDialogProps> = ({ onAddToCart, onClose }) => {
  const review = useVoiceReview();
  const recorder = useVoiceRecorder(review.load);
  const totalItems = review.confirmed.reduce((sum, item) => sum + item.quantity, 0);

  const confirmItems = () => {
    review.confirmed.forEach((item) => onAddToCart(item.dish, item.variant, item.quantity));
    onClose();
  };

  const rerecord = () => {
    review.reset();
    recorder.clearError();
  };

  const footer = () => {
    if (review.heard) {
      return (
        <>
          <Button icon={<FaRedo />} onClick={rerecord}>Re-record</Button>
          <Button variant="primary" icon={<FaShoppingCart />} onClick={confirmItems} disabled={review.confirmed.length === 0}>
            Add {totalItems > 0 ? `${totalItems} item${totalItems === 1 ? "" : "s"}` : "items"}
          </Button>
        </>
      );
    }
    if (recorder.phase === "recording") {
      return (
        <>
          <Button onClick={recorder.cancel}>Cancel</Button>
          <Button variant="danger" icon={<FaStop />} onClick={recorder.stop}>Stop</Button>
        </>
      );
    }
    return recorder.phase === "idle" && <Button variant="primary" icon={<FaMicrophone />} onClick={recorder.start}>Start</Button>;
  };

  return (
    <Dialog open onClose={onClose} closeOnOutside={false} title="Voice order" footer={footer() || undefined}>
      {review.heard ? <VoiceReview review={review} /> : <VoiceRecorderPanel {...recorder} />}
    </Dialog>
  );
};

export default VoiceOrderDialog;
