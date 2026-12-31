import { connectWebSocket, disconnectWebSocket } from "@/api/websocket";
import { defineStore } from "pinia";
import { apiClient } from "@/api/client";

export type NotificationTopic = "DOMAIN_EXPIRATION" | "SSL_EXPIRATION";
export type NotificationStatus = "UNREAD" | "READ";

export interface Notification {
  id: string;
  message: string;
  topic: NotificationTopic;
  status: NotificationStatus;
  createdAt: string;
}

const byNewest = (a: Notification, b: Notification) => b.createdAt.localeCompare(a.createdAt);

export const useNotificationsStore = defineStore("notifications", {
  state: () => ({
    notifications: [] as Notification[],
  }),
  getters: {
    unreadCount: (state) => state.notifications.filter(({ status }) => status === "UNREAD").length,
  },
  actions: {
    async fetchAllNotifications() {
      const { data } = await apiClient.get<Notification[]>("/notifications");
      this.notifications = data.sort(byNewest);
    },
    connectWebSocket(accessToken: string) {
      connectWebSocket<Notification>(accessToken, (notification) => this.handleIncomingNotification(notification));
    },
    disconnectWebSocket() {
      disconnectWebSocket();
    },
    handleIncomingNotification(notification: Notification) {
      if (this.notifications.some(({ id }) => id === notification.id)) {
        return;
      }

      this.notifications = [...this.notifications, notification].sort(byNewest);
    },
    async markAsRead(notificationId: string) {
      await apiClient.patch(`/notifications/${notificationId}/read`);

      const notification = this.notifications.find(({ id }) => id === notificationId);
      if (notification) {
        notification.status = "READ";
      }
    },
    async markAllAsRead() {
      await apiClient.patch("/notifications/read-all");

      this.notifications.forEach((notification) => {
        notification.status = "READ";
      });
    },
    clearNotifications() {
      this.notifications = [];
    },
  },
});
