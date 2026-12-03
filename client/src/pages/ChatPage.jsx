import { useEffect, useMemo, useRef, useState } from "react";
import {
  Send,
  Users,
  ShieldAlert,
  Lock,
  Unlock,
  Check,
  CheckCheck,
  Eye,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { apiRequest } from "../services/api";

const formatMsgTime = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatFullDateTime = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function ChatPage() {
  const { user } = useAuth();
  const { socket, setUnreadChatCount } = useSocket();

  const [rooms, setRooms] = useState([]);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [togglingMode, setTogglingMode] = useState(false);
  const [receiptModalMsg, setReceiptModalMsg] = useState(null);
  const [errorBanner, setErrorBanner] = useState("");

  const messagesEndRef = useRef(null);

  const activeRoom = useMemo(
    () => rooms.find((r) => r._id === selectedRoomId) || null,
    [rooms, selectedRoomId]
  );

  // Teacher Adviser can toggle Teacher-Only mode for their room
  const canToggleTeacherOnly = useMemo(() => {
    if (!activeRoom || !user) return false;
    const adviserId = activeRoom.adviser?._id || activeRoom.adviser;
    return adviserId?.toString() === user._id.toString();
  }, [activeRoom, user]);

  // Parents cannot type when Teacher-Only mode is ON
  const isParentBlocked = Boolean(activeRoom?.teacherOnlyMode && user?.role === "parent");

  const loadRooms = async () => {
    try {
      const data = await apiRequest("/chat/rooms");
      const list = data.rooms || [];
      setRooms(list);
      setUnreadChatCount(0);

      if (list.length > 0 && !selectedRoomId) {
        setSelectedRoomId(list[0]._id);
      }
    } catch (err) {
      setErrorBanner(err.message || "Failed to load classroom chat.");
    } finally {
      setLoadingRooms(false);
    }
  };

  const loadMessages = async (roomId) => {
    if (!roomId) return;
    setLoadingMessages(true);
    try {
      const data = await apiRequest(`/chat/rooms/${roomId}/messages`);
      setMessages(data.messages || []);

      // Update room's local teacherOnlyMode if changed
      if (typeof data.teacherOnlyMode === "boolean") {
        setRooms((prev) =>
          prev.map((r) =>
            r._id === roomId ? { ...r, teacherOnlyMode: data.teacherOnlyMode } : r
          )
        );
      }

      if (socket) {
        socket.emit("join_room", { roomId });
        socket.emit("mark_messages_read", { roomId });
      }
      setUnreadChatCount(0);
    } catch (err) {
      setErrorBanner(err.message || "Failed to load messages.");
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, []);

  useEffect(() => {
    if (selectedRoomId) {
      loadMessages(selectedRoomId);
    }
  }, [selectedRoomId, socket]);

  // Auto-scroll to bottom when messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Real-time Socket.IO event listeners
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = ({ message, roomId }) => {
      if (roomId === selectedRoomId) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === message._id)) return prev;
          return [...prev, message];
        });

        const senderId = message?.sender?._id || message?.sender;
        if (senderId?.toString() !== user?._id?.toString()) {
          socket.emit("mark_messages_read", { roomId });
        }
      }
    };

    const handleReceiptsUpdated = ({ roomId, messages: updatedList }) => {
      if (roomId === selectedRoomId) {
        setMessages(updatedList || []);
      }
    };

    const handleTeacherOnlyUpdated = ({ roomId, teacherOnlyMode }) => {
      setRooms((prev) =>
        prev.map((r) => (r._id === roomId ? { ...r, teacherOnlyMode } : r))
      );
    };

    const handleChatError = ({ message }) => {
      setErrorBanner(message || "Unable to complete chat action.");
    };

    socket.on("new_message", handleNewMessage);
    socket.on("messages_receipt_updated", handleReceiptsUpdated);
    socket.on("teacher_only_updated", handleTeacherOnlyUpdated);
    socket.on("chat_error", handleChatError);

    return () => {
      socket.off("new_message", handleNewMessage);
      socket.off("messages_receipt_updated", handleReceiptsUpdated);
      socket.off("teacher_only_updated", handleTeacherOnlyUpdated);
      socket.off("chat_error", handleChatError);
    };
  }, [socket, selectedRoomId, user?._id]);

  const handleSend = (e) => {
    e.preventDefault();
    setErrorBanner("");

    const trimmed = draft.trim();
    if (!trimmed || !selectedRoomId || isParentBlocked) return;

    if (socket && socket.connected) {
      socket.emit("send_message", { roomId: selectedRoomId, text: trimmed });
      setDraft("");
    } else {
      setErrorBanner("Reconnecting to real-time chat server... please try again.");
    }
  };

  const handleToggleTeacherOnly = async () => {
    if (!activeRoom) return;
    setTogglingMode(true);
    setErrorBanner("");

    try {
      const nextValue = !activeRoom.teacherOnlyMode;
      const res = await apiRequest(`/chat/rooms/${activeRoom._id}/teacher-only`, {
        method: "PATCH",
        body: JSON.stringify({ teacherOnlyMode: nextValue }),
      });

      setRooms((prev) =>
        prev.map((r) =>
          r._id === activeRoom._id ? { ...r, teacherOnlyMode: res.teacherOnlyMode } : r
        )
      );
    } catch (err) {
      setErrorBanner(err.message || "Could not change Teacher-Only mode.");
    } finally {
      setTogglingMode(false);
    }
  };

  // Computes clear group read/delivery label for messages sent by the current user
  const getReceiptSummary = (msg) => {
    const myId = user?._id?.toString();
    const readers = (msg.readBy || []).filter(
      (r) => (r.user?._id || r.user)?.toString() !== myId
    );
    const deliveredOthers = (msg.deliveredTo || []).filter(
      (d) => (d.user?._id || d.user)?.toString() !== myId
    );

    if (readers.length > 0) {
      return {
        label: `Seen by ${readers.length}`,
        icon: "seen",
        readers,
      };
    }

    if (deliveredOthers.length > 0) {
      return {
        label: "Delivered",
        icon: "delivered",
        readers: [],
      };
    }

    return {
      label: "Sent",
      icon: "sent",
      readers: [],
    };
  };

  if (loadingRooms) {
    return (
      <div className="card" style={{ textAlign: "center", padding: 36 }}>
        <div className="spinner" style={{ margin: "0 auto 12px auto" }} />
        <p style={{ color: "var(--text-muted)" }}>Loading classroom group chat...</p>
      </div>
    );
  }

  if (rooms.length === 0) {
    return (
      <div className="card" style={{ textAlign: "center", padding: 36 }}>
        <Users size={34} style={{ color: "var(--brown-warm)", marginBottom: 10 }} />
        <h2 className="card-title">No Classroom Assigned Yet</h2>
        <p className="card-subtitle" style={{ marginBottom: 0 }}>
          Please ask the School Admin to assign your account to a Grade &amp; Section room.
        </p>
      </div>
    );
  }

  return (
    <div className="chat-shell">
      {/* Top Chat Header Bar (Messenger Style) */}
      <div className="chat-topbar">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h2 style={{ fontSize: "1.08rem", fontWeight: 800, color: "var(--brown-dark)" }}>
              {activeRoom?.roomName} Group Chat
            </h2>
            {activeRoom?.teacherOnlyMode && (
              <span
                className="role-pill"
                style={{ backgroundColor: "var(--danger-soft)", color: "var(--danger)" }}
              >
                Teacher-Only Mode
              </span>
            )}
          </div>
          <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: 2 }}>
            Adviser: <strong>{activeRoom?.adviser?.fullName || "Unassigned"}</strong> •{" "}
            {activeRoom?.members?.length || 0} member(s)
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {canToggleTeacherOnly && (
            <button
              type="button"
              className={`btn ${activeRoom?.teacherOnlyMode ? "btn-accent" : "btn-outline"}`}
              style={{ padding: "7px 12px", fontSize: "0.82rem" }}
              disabled={togglingMode}
              onClick={handleToggleTeacherOnly}
            >
              {activeRoom?.teacherOnlyMode ? <Unlock size={15} /> : <Lock size={15} />}
              <span>
                {activeRoom?.teacherOnlyMode ? "Allow Parents to Reply" : "Teacher-Only Mode"}
              </span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: "7px 12px", fontSize: "0.82rem" }}
            onClick={() => setShowMembers((prev) => !prev)}
          >
            <Users size={15} />
            <span>Members ({activeRoom?.members?.length || 0})</span>
          </button>
        </div>
      </div>

      {errorBanner && (
        <div
          className="alert-box alert-error"
          style={{ margin: "10px 14px 0 14px", display: "flex", justifyContent: "space-between" }}
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner("")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Classroom Members Panel */}
      {showMembers && (
        <div className="chat-members-drawer">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <strong style={{ fontSize: "0.9rem", color: "var(--brown-dark)" }}>
              Classroom Members ({activeRoom?.roomName})
            </strong>
            <button
              type="button"
              onClick={() => setShowMembers(false)}
              style={{ background: "none", border: "none", cursor: "pointer" }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {(activeRoom?.members || []).map((m) => (
              <div
                key={m._id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  backgroundColor: "var(--white)",
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-color)",
                }}
              >
                <div>
                  <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "var(--brown-dark)" }}>
                    {m.fullName}
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>{m.badge}</div>
                </div>
                <span className="role-pill">{m.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Message Stream */}
      <div className="chat-messages-area">
        {loadingMessages ? (
          <div style={{ textAlign: "center", padding: 28 }}>
            <div className="spinner" style={{ margin: "0 auto" }} />
          </div>
        ) : messages.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
            <p style={{ fontWeight: 600, color: "var(--brown-dark)" }}>
              Welcome to {activeRoom?.roomName} Group Chat!
            </p>
            <p style={{ fontSize: "0.85rem", marginTop: 4 }}>
              Messages sent here stay saved in the database.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const senderId = msg.sender?._id || msg.sender;
            const isMine = senderId?.toString() === user?._id?.toString();
            const receipt = isMine ? getReceiptSummary(msg) : null;

            return (
              <div
                key={msg._id}
                className={`chat-bubble-row ${isMine ? "mine" : "theirs"}`}
              >
                {!isMine && (
                  <div className="chat-sender-label">
                    {msg.sender?.fullName || "Member"}{" "}
                    <span>• {msg.sender?.role === "teacher" ? "Adviser" : "Parent"}</span>
                  </div>
                )}

                <div className={`chat-bubble ${isMine ? "mine" : "theirs"}`}>
                  <p>{msg.text}</p>
                  <div className="chat-meta-line">
                    <span>{formatMsgTime(msg.createdAt)}</span>
                  </div>
                </div>

                {isMine && receipt && (
                  <button
                    type="button"
                    className="receipt-btn"
                    onClick={() => setReceiptModalMsg({ msg, receipt })}
                    title="Tap to see who has seen this message"
                  >
                    {receipt.icon === "seen" && <Eye size={12} />}
                    {receipt.icon === "delivered" && <CheckCheck size={12} />}
                    {receipt.icon === "sent" && <Check size={12} />}
                    <span>{receipt.label}</span>
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer or Teacher-Only Read-Only Notice */}
      {isParentBlocked ? (
        <div className="chat-locked-banner">
          <ShieldAlert size={18} style={{ color: "var(--danger)", flexShrink: 0 }} />
          <div>
            <strong>Teacher-Only Mode is ON</strong>
            <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
              Only the Teacher Adviser can send messages right now. You can still read all messages.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSend} className="chat-composer">
          <input
            type="text"
            className="input-control"
            placeholder={`Message ${activeRoom?.roomName}...`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!draft.trim()}
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </form>
      )}

      {/* Per-Member Read Receipt Details Modal */}
      {receiptModalMsg && (
        <div
          className="modal-backdrop"
          onClick={() => setReceiptModalMsg(null)}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--brown-dark)" }}>
                Message Receipt Details
              </h3>
              <button
                type="button"
                onClick={() => setReceiptModalMsg(null)}
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <p
              style={{
                backgroundColor: "var(--cream)",
                padding: "10px 12px",
                borderRadius: 8,
                fontSize: "0.88rem",
                marginBottom: 14,
              }}
            >
              “{receiptModalMsg.msg.text}”
            </p>

            <strong style={{ fontSize: "0.84rem", color: "var(--accent-teal)" }}>
              Seen by ({receiptModalMsg.receipt.readers.length})
            </strong>

            {receiptModalMsg.receipt.readers.length === 0 ? (
              <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", marginTop: 6 }}>
                No other group members have opened this message yet.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                {receiptModalMsg.receipt.readers.map((r, idx) => (
                  <div
                    key={r.user?._id || idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.85rem",
                      padding: "8px 10px",
                      backgroundColor: "var(--cream)",
                      borderRadius: 8,
                    }}
                  >
                    <strong>{r.user?.fullName || "Member"}</strong>
                    <span style={{ color: "var(--text-muted)", fontSize: "0.76rem" }}>
                      {formatFullDateTime(r.readAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}