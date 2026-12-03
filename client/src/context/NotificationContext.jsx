import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, X } from "lucide-react";
import { useAuth } from "./AuthContext";
import { useSocket } from "./SocketContext";
import { apiRequest } from "../services/api";
import {
  playNotificationChime,
  triggerDeviceVibration,
  syncAppIconBadge,
} from "../utils/alertFeedback";

const NotificationContext = createContext(null);

const urlBase64ToUint8Array = (base64String) => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const NotificationProvider = ({ children }) => {
  const { user } = useAuth();
  const { socket, unreadChatCount, setUnreadChatCount } = useSocket();
  const location = useLocation();

  // Keep latest route inside a ref so socket listeners always know which page is open
  const pathnameRef = useRef(location.pathname);

  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [toast, setToast] = useState(null);
  const [permissionState, setPermissionState] = useState(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );
  const [pushStatusMsg, setPushStatusMsg] = useState("");

  useEffect(() => {
    pathnameRef.current = location.pathname;

    // Automatically clear the matching badge when the user opens that tab
    if (location.pathname === "/announcements") {
      setUnreadAnnouncements(0);
    }
    if (location.pathname === "/chat") {
      setUnreadChatCount(0);
    }
  }, [location.pathname, setUnreadChatCount]);

  const refreshUnreadAnnouncements = useCallback(async () => {
    if (!user) {
      setUnreadAnnouncements(0);
      return;
    }
    try {
      const data = await apiRequest("/announcements");
      setUnreadAnnouncements(data.unreadCount || 0);
    } catch {
      // Ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    refreshUnreadAnnouncements();
  }, [refreshUnreadAnnouncements]);

  // Keep App Icon badge synced with total unread announcements + unread chat messages
  useEffect(() => {
    const totalUnread = (unreadAnnouncements || 0) + (unreadChatCount || 0);
    syncAppIconBadge(totalUnread);
  }, [unreadAnnouncements, unreadChatCount]);

  const registerPushSubscription = useCallback(
    async (askPermission = false) => {
      setPushStatusMsg("");
      if (!user) return;

      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        setPushStatusMsg("Push notifications are not supported on this browser.");
        return;
      }

      try {
        let perm = Notification.permission;
        if (askPermission && perm !== "granted") {
          perm = await Notification.requestPermission();
        }
        setPermissionState(perm);

        if (perm !== "granted") {
          if (askPermission) {
            setPushStatusMsg("Notification permission was not granted.");
          }
          return;
        }

        const { publicKey } = await apiRequest("/push/vapid-public-key");
        if (!publicKey) {
          setPushStatusMsg("Server VAPID public key is not configured yet.");
          return;
        }

        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();

        if (!subscription) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey),
          });
        }

        await apiRequest("/push/subscribe", {
          method: "POST",
          body: JSON.stringify({
            subscription,
            userAgent: navigator.userAgent,
          }),
        });

        setPushStatusMsg("Push alerts, sound & vibration active on this device.");
      } catch (err) {
        console.error("Push subscription error:", err);
        setPushStatusMsg("Could not enable push notifications on this device.");
      }
    },
    [user]
  );

  useEffect(() => {
    if (user && typeof Notification !== "undefined" && Notification.permission === "granted") {
      registerPushSubscription(false);
    }
  }, [user, registerPushSubscription]);

  // Listen for real-time in-app Socket.IO events (announcements & chat messages)
  useEffect(() => {
    if (!socket || !user) return;

    const handleNewAnnouncement = ({ announcement }) => {
      if (announcement?.author?._id === user._id) return;

      playNotificationChime();
      triggerDeviceVibration([180, 90, 180]);

      if (pathnameRef.current !== "/announcements") {
        setUnreadAnnouncements((prev) => prev + 1);
      }

      setToast({
        id: Date.now(),
        title: `${announcement.category}: ${announcement.title}`,
        body: announcement.content || "",
        url: "/announcements",
      });
    };

    const handleNewMessage = ({ message }) => {
      const senderId = message?.sender?._id || message?.sender;
      if (!senderId || senderId.toString() === user._id.toString()) return;

      playNotificationChime();
      triggerDeviceVibration([150, 70, 150]);

      if (pathnameRef.current !== "/chat") {
        setToast({
          id: Date.now(),
          title: `New message from ${message.sender?.fullName || "Classroom"}`,
          body: message.text || "",
          url: "/chat",
        });
      }
    };

    socket.on("new_announcement", handleNewAnnouncement);
    socket.on("new_message", handleNewMessage);

    return () => {
      socket.off("new_announcement", handleNewAnnouncement);
      socket.off("new_message", handleNewMessage);
    };
  }, [socket, user]);

  // Auto-hide in-app toast after 5 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <NotificationContext.Provider
      value={{
        unreadAnnouncements,
        setUnreadAnnouncements,
        refreshUnreadAnnouncements,
        permissionState,
        pushStatusMsg,
        registerPushSubscription,
        clearChatUnread: () => setUnreadChatCount(0),
      }}
    >
      {children}
      {toast && <InAppToast toast={toast} onClose={() => setToast(null)} />}
    </NotificationContext.Provider>
  );
};

function InAppToast({ toast, onClose }) {
  const navigate = useNavigate();

  const handleOpen = () => {
    onClose();
    navigate(toast.url || "/announcements");
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 16,
        right: 16,
        left: 16,
        margin: "0 auto",
        maxWidth: 420,
        backgroundColor: "var(--brown-dark)",
        color: "var(--white)",
        borderRadius: "var(--radius-md)",
        padding: "14px 16px",
        boxShadow: "var(--shadow-md)",
        zIndex: 100,
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        cursor: "pointer",
      }}
      onClick={handleOpen}
    >
      <div
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          backgroundColor: "var(--accent-teal)",
          color: "var(--white)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Bell size={18} />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "0.88rem", fontWeight: 700 }}>{toast.title}</div>
        <div
          style={{
            fontSize: "0.8rem",
            color: "var(--brown-light)",
            marginTop: 2,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {toast.body}
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        style={{
          background: "none",
          border: "none",
          color: "var(--white)",
          cursor: "pointer",
          padding: 2,
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used inside NotificationProvider");
  }
  return ctx;
};