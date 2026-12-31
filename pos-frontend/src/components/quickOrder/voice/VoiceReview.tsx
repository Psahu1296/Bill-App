import React from "react";
import { FaTimes } from "react-icons/fa";
import { Button } from "../../ui";
import { rupees } from "../../../utils/money";
import type { VoiceReviewState } from "./useVoiceReview";

const VoiceReview: React.FC<{ review: VoiceReviewState }> = ({ review }) => {
  const { confirmed, ambiguous, unmatched } = review;

  return (
    <div className="space-y-5">
      {confirmed.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-bold text-dhaba-muted">Recognised ({confirmed.length})</h3>
          {confirmed.map((item) => (
            <div key={item.key} className="surface space-y-2 rounded-xl p-2">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-dhaba-text">{item.dish.name}</p>
                <Button size="sm" aria-label={`One less ${item.dish.name}`} onClick={() => review.changeQty(item.key, -1)}>−</Button>
                <span className="w-7 text-center text-sm font-bold tabular-nums text-dhaba-text">{item.quantity}</span>
                <Button size="sm" aria-label={`One more ${item.dish.name}`} onClick={() => review.changeQty(item.key, 1)}>+</Button>
                <span className="w-16 text-right text-sm font-bold tabular-nums text-dhaba-accent">{rupees(item.variant.price * item.quantity)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {item.dish.variants.map((v) => (
                  <Button
                    key={v.size}
                    size="sm"
                    variant={item.variant.size === v.size ? "success" : "secondary"}
                    aria-pressed={item.variant.size === v.size}
                    onClick={() => review.changeVariant(item.key, item.dish, v)}
                  >
                    {v.size}
                  </Button>
                ))}
                <span className="text-xs text-dhaba-muted">{rupees(item.variant.price)} each</span>
              </div>
            </div>
          ))}
        </section>
      )}

      {ambiguous.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-bold text-dhaba-warning">Pick one ({ambiguous.length})</h3>
          {ambiguous.map((item) => (
            <div key={item.query} className="surface space-y-2 rounded-xl p-3">
              <p className="text-sm text-dhaba-text">"{item.query}" × {item.quantity}</p>
              <div className="flex flex-wrap gap-1.5">
                {item.candidates.map((dish) => (
                  <Button key={dish._id} size="sm" onClick={() => review.pickCandidate(item, dish)}>{dish.name}</Button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {unmatched.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-bold text-dhaba-danger-text">Not found ({unmatched.length})</h3>
          {unmatched.map((phrase) => (
            <div key={phrase} className="surface flex items-center justify-between gap-2 rounded-xl py-1 pl-3 pr-1">
              <p className="text-sm text-dhaba-muted">"{phrase}"</p>
              <button type="button" aria-label={`Dismiss ${phrase}`} className="icon-btn" onClick={() => review.dismissUnmatched(phrase)}>
                <FaTimes />
              </button>
            </div>
          ))}
        </section>
      )}

      {confirmed.length === 0 && ambiguous.length === 0 && (
        <p className="py-6 text-center text-sm text-dhaba-muted">Nothing was recognised. Try recording again.</p>
      )}
    </div>
  );
};

export default VoiceReview;
