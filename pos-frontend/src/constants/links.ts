export const API_URL: string = import.meta.env.VITE_BACKEND_URL || "https://api-prod.sahudhaba.in";
export const CUSTOMER_URL = import.meta.env.VITE_CUSTOMER_APP_URL as string | undefined;

/** A link into the customer app that tells it which API to talk to. Values are not encoded. */
export const customerLink = (params: Record<string, string | number> = {}) => {
  const query = Object.entries(params).map(([key, value]) => `${key}=${value}&`).join("");
  return `${CUSTOMER_URL ?? ""}/?${query}api=${API_URL}`;
};
