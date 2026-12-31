interface UpiRequest {
  upiId: string;
  name: string;
  amount: number;
  note: string;
}

/** The link a UPI app opens with the payee and amount already filled in. */
export const upiLink = ({ upiId, name, amount, note }: UpiRequest) =>
  `upi://pay?pa=${upiId}&pn=${encodeURIComponent(name)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
