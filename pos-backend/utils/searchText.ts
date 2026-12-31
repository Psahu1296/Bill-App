/** A case-blind "contains" filter for typed text: "(" is a letter to look for, not a pattern. */
export const contains = (text: string) => ({
  $regex: text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  $options: "i",
});
