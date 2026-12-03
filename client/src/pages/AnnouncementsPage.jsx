import { useEffect, useState } from "react";
import { Megaphone, PlusCircle, Trash2, Calendar, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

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
  const isAdmin = user?.role === "admin";

  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Announcement");
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadAnnouncements = async () => {
    try {
      const data = await apiRequest("/announcements");
      setAnnouncements(data.announcements || []);

      // If there were unread announcements, mark them read now that the user opened the feed
      if (data.unreadCount > 0) {
        await apiRequest("/announcements/mark-read", { method: "POST" });
      }
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to load announcements." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handlePost = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    setPosting(true);

    try {
      const data = await apiRequest("/announcements", {
        method: "POST",
        body: JSON.stringify({ title, category, content }),
      });

      setAnnouncements((prev) => [data.announcement, ...prev]);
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
    if (!window.confirm("Delete this announcement?")) return;

    try {
      await apiRequest(`/announcements/${id}`, { method: "DELETE" });
      setAnnouncements((prev) => prev.filter((item) => item._id !== id));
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
                  required
                />
              </div>

              <div className="field-group">
                <label className="field-label">Notice Type</label>
                <select
                  className="input-control"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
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
                required
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={posting}>
                <PlusCircle size={17} />
                <span>{posting ? "Publishing..." : "Publish to Feed"}</span>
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
            No Announcements Posted Yet
          </h3>
          <p style={{ color: "var(--text-muted)", fontSize: "0.86rem", marginTop: 4 }}>
            Official school memos and announcements will appear here.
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
                  title="Delete announcement"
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