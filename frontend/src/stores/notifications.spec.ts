import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { useNotificationsStore, type Notification } from "./notifications";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), patch: vi.fn() } }));
vi.mock("@/api/websocket", () => ({ connectWebSocket: vi.fn(), disconnectWebSocket: vi.fn() }));

const createNotification = (id: string, createdAt: string): Notification => ({
  id,
  message: "test",
  topic: "DOMAIN_EXPIRATION",
  status: "UNREAD",
  createdAt,
});

describe("Notifications Store", () => {
  const older = createNotification("1", "2025-01-01T00:00:00Z");
  const newer = createNotification("2", "2025-01-02T00:00:00Z");

  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.mocked(apiClient.get).mockResolvedValue({ data: [{ ...older }] });
    await useNotificationsStore().fetchAllNotifications();
  });

  it("adds an incoming notification at the beginning, but only once", () => {
    const store = useNotificationsStore();
    store.handleIncomingNotification(newer);
    store.handleIncomingNotification(newer);
    expect(store.notifications.map(({ id }) => id)).toEqual(["2", "1"]);
    expect(store.unreadCount).toBe(2);
  });

  it("marks notifications as read", async () => {
    const store = useNotificationsStore();
    store.handleIncomingNotification({ ...newer });
    await store.markAsRead("1");
    expect(store.unreadCount).toBe(1);
    await store.markAllAsRead();
    expect(store.unreadCount).toBe(0);
  });
});
