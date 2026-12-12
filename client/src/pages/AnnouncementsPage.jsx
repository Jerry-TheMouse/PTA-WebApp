import { useCallback, useEffect, useState } from "react";
import { Megaphone, PlusCircle, Trash2, Calendar, CheckCircle2, WifiOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { apiRequest } from "../services/api";
import {
  getCachedAnnouncements,
  saveCachedAnnouncements,
} from "../utils/offlineCache";

const formatDateTime = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const isAdmin = user?.role === "admin";

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [announcements, setAnnouncements] = useState(() => {
    const cached = getCachedAnnouncements(user?._id);
    return cached.items || [];
  });
  const [loading, setLoading] = useState(() => {
    const cached = getCachedAnnouncements(user?._id);
    return (cached.items || []).length === 0;
  });
  const [viewingCachedOnly, setViewingCachedOnly] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Announcement");
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadAnnouncements = useCallback(async () => {
    if (!user?._id) return;

    // Show saved posts immediately while checking the server
    const cached = getCachedAnnouncements(user._id);
    if (cached.items?.length > 0) {
      setAnnouncements(cached.items);
      setLoading(false);
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setViewingCachedOnly(true);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest("/announcements");
      const freshList = data.announcements || [];
      setAnnouncements(freshList);
      saveCachedAnnouncements(user._id, freshList);
      setViewingCachedOnly(false);

      if (data.unreadCount > 0) {
        await apiRequest("/announcements/mark-read", { method: "POST" });
      }
    } catch (err) {
      // Keep showing cached announcements instead of wiping the page
      setViewingCachedOnly(true);
      if ((cached.items || []).length === 0) {
        setFeedback({
          type: "error",
          text: "Unable to load new announcements. Please check your internet connection.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useEffect(() => {
    loadAnnouncements();

    const handleOnline = () => {
      setIsOnline(true);
      loadAnnouncements();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setViewingCachedOnly(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [loadAnnouncements]);

  // Add newly posted announcements live and save them to offline cache
  useEffect(() => {
    if (!socket || !user?._id) return;

    const handleNewAnnouncement = ({ announcement }) => {
      if (!announcement) return;
      setAnnouncements((prev) => {
        if (prev.some((item) => item._id === announcement._id)) return prev;
        const updated = [announcement, ...prev];
        saveCachedAnnouncements(user._id, updated);
        return updated;
      });
    };

    socket.on("new_announcement", handleNewAnnouncement);
    return () => socket.off("new_announcement", handleNewAnnouncement);
  }, [socket, user?._id]);

  const handlePost = async (e) => {
    e.preventDefault();
    if (!isOnline) {
      setFeedback({ type: "error", text: "You are offline. Reconnect to publish a post." });
      return;
    }

    setFeedback({ type: "", text: "" });
    setPosting(true);

    try {
      const data = await apiRequest("/announcements", {
        method: "POST",
        body: JSON.stringify({ title, category, content }),
      });

      setAnnouncements((prev) => {
        const updated = [data.announcement, ...prev];
        saveCachedAnnouncements(user._id, updated);
        return updated;
      });
      setTitle("");
      setContent("");
      setCategory("Announcement");
      setFeedback({ type: "success", text: data.message });
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to post announcement." });
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!isOnline) return;
    if (!window.confirm("Delete this announcement?")) return;

    try {
      await apiRequest(`/announcements/${id}`, { method: "DELETE" });
      setAnnouncements((prev) => {
        const updated = prev.filter((item) => item._id !== id);
        saveCachedAnnouncements(user._id, updated);
        return updated;
      });
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to delete announcement." });
    }
  };

  const getCategoryBadgeStyle = (cat) => {
    if (cat === "Urgent") {
      return { backgroundColor: "var(--danger-soft)", color: "var(--danger)" };
    }
    if (cat === "Memo") {
      return { backgroundColor: "var(--cream-dark)", color: "var(--brown-dark)" };
    }
    return { backgroundColor: "var(--accent-teal-soft)", color: "var(--accent-teal)" };
  };

  return (
    <div>
      {/* Admin-Only Composer Card */}
      {isAdmin && (
        <section className="card">
          <h2 className="card-title">Post School Announcement or Memo</h2>
          <p className="card-subtitle">
            Only the School Admin can post updates to the main feed for all Teachers and Parents.
          </p>

          {feedback.text && (
            <div
              className={`alert-box ${
                feedback.type === "error" ? "alert-error" : "alert-success"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handlePost} className="form-stack">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 180px", gap: 12 }}>
              <div className="field-group">
                <label className="field-label">Subject / Title</label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="e.g. General PTA Assembly Meeting"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={!isOnline}
                  required
                />
              </div>

              <div className="field-group">
                <label className="field-label">Notice Type</label>
                <select
                  className="input-control"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={!isOnline}
                >
                  <option value="Announcement">Announcement</option>
                  <option value="Memo">School Memo</option>
                  <option value="Urgent">Urgent Notice</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">Message Details</label>
              <textarea
                className="input-control"
                rows={4}
                placeholder="Write the full announcement or memorandum details here..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                style={{ resize: "vertical" }}
                disabled={!isOnline}
                required
              />
            </div>

            <div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={posting || !isOnline}
              >
                <PlusCircle size={17} />
                <span>
                  {!isOnline
                    ? "Internet Required to Publish"
                    : posting
                    ? "Publishing..."
                    : "Publish to Feed"}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Feed Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 14,
          padding: "0 2px",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <div>
          <h2 style={{ fontSize: "1.18rem", color: "var(--brown-dark)", fontWeight: 800 }}>
            School Announcements &amp; Memos
          </h2>
          <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            Official updates from Lamion Walking (ANNEX) Primary School
          </p>
        </div>

        {(!isOnline || viewingCachedOnly) && (
          <span
            className="role-pill"
            style={{
              backgroundColor: "var(--cream-dark)",
              color: "var(--brown-dark)",
              gap: 5,
            }}
          >
            <WifiOff size={13} />
            <span>Saved Offline Copy</span>
          </span>
        )}
      </div>

      {!isAdmin && feedback.text && (
        <div className="alert-box alert-error">{feedback.text}</div>
      )}

      {loading ? (
        <div className="card" style={{ textAlign: "center", padding: 36 }}>
          <div className="spinner" style={{ margin: "0 auto 12px auto" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Loading announcements...
          </p>
        </div>
      ) : announcements.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 36 }}>
          <Megaphone size={34} style={{ color: "var(--brown-warm)", marginBottom: 10 }} />
          <h3 style={{ color: "var(--brown-dark)", fontSize: "1rem" }}>
            {!isOnline
              ? "No Saved Announcements Yet"
              : "No Announcements Posted Yet"}
          </h3>
          <p style={{ color: "var(--text-muted)", fontSize: "0.86rem", marginTop: 4 }}>
            {!isOnline
              ? "Connect to the internet once to download school posts for offline viewing."
              : "Official school memos and announcements will appear here."}
          </p>
        </div>
      ) : (
        announcements.map((item) => (
          <article
            key={item._id}
            className="card"
            style={{
              borderLeft: item.isRead
                ? "4px solid var(--brown-warm)"
                : "4px solid var(--accent-teal)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                marginBottom: 10,
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span
                    className="role-pill"
                    style={getCategoryBadgeStyle(item.category)}
                  >
                    {item.category}
                  </span>
                  {!item.isRead && (
                    <span
                      className="role-pill"
                      style={{
                        backgroundColor: "var(--accent-teal)",
                        color: "var(--white)",
                      }}
                    >
                      New
                    </span>
                  )}
                </div>

                <h3
                  style={{
                    fontSize: "1.08rem",
                    fontWeight: 700,
                    color: "var(--brown-dark)",
                    marginTop: 8,
                  }}
                >
                  {item.title}
                </h3>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  className="btn-tiny-logout"
                  onClick={() => handleDelete(item._id)}
                  disabled={!isOnline}
                  title={isOnline ? "Delete announcement" : "Reconnect to delete"}
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              )}
            </div>

            <p
              style={{
                fontSize: "0.94rem",
                lineHeight: 1.6,
                color: "var(--text-main)",
                whiteSpace: "pre-wrap",
                marginBottom: 14,
              }}
            >
              {item.content}
            </p>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 8,
                paddingTop: 10,
                borderTop: "1px solid var(--cream-dark)",
                fontSize: "0.78rem",
                color: "var(--text-muted)",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Calendar size={14} />
                Posted by <strong>{item.author?.fullName || "School Admin"}</strong> •{" "}
                {formatDateTime(item.createdAt)}
              </span>

              {isAdmin && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <CheckCircle2 size={14} style={{ color: "var(--accent-teal)" }} />
                  Viewed by {item.readCount || 0} user(s)
                </span>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  );
}