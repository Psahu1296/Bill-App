import axios from "axios";

const defaultHeader = {
  "Content-Type": "application/json",
  Accept: "application/json",
};

// In dev Vite proxies /api → localhost:5001, so baseURL can be empty.
// In the packaged Electron app (loaded from app://-) there is no proxy,
// so we must point directly at the Railway backend.
const backendBase = import.meta.env.VITE_BACKEND_URL ?? "https://api-prod.sahudhaba.in";
const baseURL = import.meta.env.DEV ? "" : backendBase;
export const apiBaseURL = baseURL;

export const axiosWrapper = axios.create({
  baseURL,
  withCredentials: true,
  headers: { ...defaultHeader },
  timeout: 15_000,
});

// A registered handler rather than a store import, which would be an import cycle.
let signedOutHandler: (() => void) | undefined;
export const onSignedOut = (handler: () => void) => { signedOutHandler = handler; };

// 401 means only "not signed in". A wrong password on the login form is not that.
axiosWrapper.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && error.config?.url !== "/api/user/login") signedOutHandler?.();
  return Promise.reject(error);
});
