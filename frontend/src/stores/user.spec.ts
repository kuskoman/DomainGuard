import { setActivePinia, createPinia } from "pinia";
import { useUserStore } from "@/stores/user";
import { apiClient } from "@/api/client";
import { vi, describe, beforeEach, it, expect } from "vitest";

const mockNotificationStore = {
  connectWebSocket: vi.fn(),
  disconnectWebSocket: vi.fn(),
  fetchAllNotifications: vi.fn(),
  clearNotifications: vi.fn(),
};

vi.mock("@/stores/notifications", () => ({
  useNotificationsStore: () => mockNotificationStore,
}));

vi.mock("@/api/client", () => ({
  apiClient: {
    defaults: { headers: { common: {} } },
    get: vi.fn(),
    delete: vi.fn(),
  },
}));

const TOKEN = btoa("user-id:session-id:secret");

describe("User Store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.resetAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ data: { id: "user-id", role: "ADMIN" } });
    vi.mocked(apiClient.delete).mockResolvedValue({});
  });

  it("saves access token and loads data of the user after login", async () => {
    const store = useUserStore();
    await store.logIn(TOKEN);

    expect(localStorage.getItem("accessToken")).toBe(TOKEN);
    expect(apiClient.defaults.headers.common["Authorization"]).toBe(`Bearer ${TOKEN}`);
    expect(store.isLoggedIn).toBe(true);
    expect(store.isAdmin).toBe(true);
    expect(store.currentSessionId).toBe("session-id");
    expect(mockNotificationStore.connectWebSocket).toHaveBeenCalledWith(TOKEN);
    expect(mockNotificationStore.fetchAllNotifications).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["session is deleted", () => Promise.resolve({})],
    ["server is not available", () => Promise.reject(new Error())],
  ])("clears all data on logout when %s", async (_name, response) => {
    vi.mocked(apiClient.delete).mockImplementation(response);
    const store = useUserStore();
    await store.logIn(TOKEN);
    await store.logOut();

    expect(apiClient.delete).toHaveBeenCalledWith("/sessions/current");
    expect(store.isLoggedIn).toBe(false);
    expect(store.details).toBeNull();
    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(apiClient.defaults.headers.common["Authorization"]).toBeUndefined();
    expect(mockNotificationStore.disconnectWebSocket).toHaveBeenCalledTimes(1);
    expect(mockNotificationStore.clearNotifications).toHaveBeenCalledTimes(1);
  });
});
