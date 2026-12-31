import { isAxiosError } from "axios";

const FALLBACK_MESSAGE = "The server is not responding. Try again in a moment.";

/** Returns a message from the API (NestJS returns a string or a list of validation errors). */
export const getErrorMessage = (error: unknown): string => {
  if (!isAxiosError(error)) {
    return FALLBACK_MESSAGE;
  }

  const message: unknown = error.response?.data?.message;
  if (Array.isArray(message)) {
    return message.join(", ");
  }

  return typeof message === "string" ? message : FALLBACK_MESSAGE;
};

export const getErrorStatus = (error: unknown): number | undefined =>
  isAxiosError(error) ? error.response?.status : undefined;
