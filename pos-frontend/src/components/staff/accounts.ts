import { enqueueSnackbar } from "notistack";
import { getErrorMessage } from "../../utils";

export interface Account {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
}

export const MIN_PASSWORD_LENGTH = 8;

export const showAccountError = (error: unknown, fallback: string) =>
  enqueueSnackbar(getErrorMessage(error, fallback), { variant: "error" });
