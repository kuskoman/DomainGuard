import { io, Socket } from "socket.io-client";
import { BASE_URL } from "./config";

let socket: Socket | null = null;

export const connectWebSocket = <T>(accessToken: string, onNotification: (data: T) => void) => {
  disconnectWebSocket();

  socket = io(`${BASE_URL}/api/notifications`, {
    auth: { token: accessToken },
  });
  socket.on("notification", onNotification);
};

export const disconnectWebSocket = () => {
  socket?.disconnect();
  socket = null;
};
