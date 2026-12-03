import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { apiRequest, getStoredToken } from "../services/api";

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  const refreshUnreadChatCount = useCallback(async () => {
    if (!user || user.role === "admin") {
      setUnreadChatCount(0);
      return;
    }
    try {
      const data = await apiRequest("/chat/rooms");
      setUnreadChatCount(data.totalUnread || 0);
    } catch {
      // Ignore transient network errors
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setUnreadChatCount(0);
      return;
    }

    refreshUnreadChatCount();

    const token = getStoredToken();
    const newSocket = io(window.location.origin, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    newSocket.on("new_message", ({ message }) => {
      const senderId = message?.sender?._id || message?.sender;
      if (senderId && senderId.toString() !== user._id.toString()) {
        // Increment badge if user is not currently viewing /chat
        if (window.location.pathname !== "/chat") {
          setUnreadChatCount((prev) => prev + 1);
        }
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user, refreshUnreadChatCount]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        unreadChatCount,
        setUnreadChatCount,
        refreshUnreadChatCount,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error("useSocket must be used inside SocketProvider");
  }
  return ctx;
};