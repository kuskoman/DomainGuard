import { defineStore } from "pinia";
import { apiClient } from "@/api/client";
import type { UserDetailsResponse } from "@/api/interfaces/users.responses";
import { useNotificationsStore } from "./notifications";

export const useUserStore = defineStore("user", {
  state: () => ({
    accessToken: localStorage.getItem("accessToken") || "",
    details: null as UserDetailsResponse | null,
  }),
  getters: {
    isLoggedIn: (state) => !!state.accessToken,
    isAdmin: (state) => state.details?.role === "ADMIN",
    /** Token is base64 encoded "userId:sessionId:secret" */
    currentSessionId: (state) => (state.accessToken ? atob(state.accessToken).split(":")[1] : null),
  },
  actions: {
    setAccessToken(token: string) {
      this.accessToken = token;
      localStorage.setItem("accessToken", token);
      apiClient.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    },
    /** Loads everything that depends on the logged user. Called after login and when the page is opened. */
    async initialize() {
      const notificationsStore = useNotificationsStore();
      notificationsStore.connectWebSocket(this.accessToken);
      await Promise.all([this.fetchDetails(), notificationsStore.fetchAllNotifications()]);
    },
    async logIn(token: string) {
      this.setAccessToken(token);
      await this.initialize();
    },
    async fetchDetails() {
      const { data } = await apiClient.get<UserDetailsResponse>("/users/me");
      this.details = data;
    },
    /** Removes the session from the server as well, so the token cannot be used again. */
    async logOut() {
      await apiClient.delete("/sessions/current").catch(() => undefined);
      this.clearSession();
    },
    clearSession() {
      this.accessToken = "";
      this.details = null;
      localStorage.removeItem("accessToken");
      delete apiClient.defaults.headers.common["Authorization"];
      const notificationsStore = useNotificationsStore();
      notificationsStore.disconnectWebSocket();
      notificationsStore.clearNotifications();
    },
  },
});
