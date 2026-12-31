const INR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** 1234.5 -> "₹1,234.5" */
export const rupees = (amount: number | null | undefined): string => {
  const value = Number(amount) || 0;
  return `${value < 0 ? "-" : ""}₹${INR.format(Math.abs(value))}`;
};
