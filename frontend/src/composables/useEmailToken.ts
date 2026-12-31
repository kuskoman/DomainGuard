import { useRoute, useRouter } from "vue-router";

/** Returns a token from a link in an email, and removes it from the address, so it is not left in the history. */
export const useEmailToken = (): string => {
  const { hash, path } = useRoute();
  const token = new URLSearchParams(hash.slice(1)).get("token") ?? "";
  if (token) void useRouter().replace(path);
  return token;
};
