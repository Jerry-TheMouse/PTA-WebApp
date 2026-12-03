import { useEffect, useState } from "react";
import { School, Plus, Pencil, Trash2, Check, X, Users } from "lucide-react";
import { apiRequest } from "../services/api";
import SearchableDropdown from "../components/SearchableDropdown";

export default function AdminRoomsPage() {
  const [rooms, setRooms] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create Room Form
  const [grade, setGrade] = useState("1");
  const [section, setSection] = useState("");
  const [adviserId, setAdviserId] = useState("");
  const [creating, setCreating] = useState(false);

  // Inline Edit Room State
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editForm, setEditForm] = useState({ grade: "1", section: "", adviserId: "" });
  const [savingEdit, setSavingEdit] = useState(false);

  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadData = async () => {
    try {
      const [roomsRes, teachersRes] = await Promise.all([
        apiRequest("/admin/rooms"),
        apiRequest("/admin/users?role=teacher&all=true"),
      ]);
      setRooms(roomsRes.rooms || []);
      setTeachers(teachersRes.users || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to load rooms and teachers." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Only show unassigned teachers when creating a new room (1 room per teacher rule)
  const availableTeacherOptions = teachers
    .filter((t) => !t.assignedRoom)
    .map((t) => ({
      value: t._id,
      label: t.fullName,
      sublabel: t.email,
    }));

  // When editing a room, show unassigned teachers PLUS the room's current adviser
  const getEditTeacherOptions = (room) => {
    const currentAdviserId = room.adviser?._id || "";
    return teachers
      .filter((t) => !t.assignedRoom || t._id === currentAdviserId)
      .map((t) => ({
        value: t._id,
        label: t.fullName,
        sublabel: t._id === currentAdviserId ? `${t.email} (Current Adviser)` : t.email,
      }));
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    setCreating(true);

    try {
      const data = await apiRequest("/admin/rooms", {
        method: "POST",
        body: JSON.stringify({ grade, section, adviserId }),
      });

      setFeedback({ type: "success", text: data.message });
      setGrade("1");
      setSection("");
      setAdviserId("");
      await loadData();
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to create room." });
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (room) => {
    setEditingRoomId(room._id);
    setEditForm({
      grade: String(room.grade),
      section: room.section,
      adviserId: room.adviser?._id || "",
    });
  };

  const handleSaveEdit = async (roomId) => {
    setFeedback({ type: "", text: "" });
    setSavingEdit(true);

    try {
      const data = await apiRequest(`/admin/rooms/${roomId}`, {
        method: "PUT",
        body: JSON.stringify(editForm),
      });

      setFeedback({ type: "success", text: data.message });
      setEditingRoomId(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to update room." });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteRoom = async (room) => {
    if (
      !window.confirm(
        `Delete ${room.roomName}? The adviser and parents in this room will be unassigned.`
      )
    ) {
      return;
    }

    try {
      const data = await apiRequest(`/admin/rooms/${room._id}`, { method: "DELETE" });
      setFeedback({ type: "success", text: data.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to delete room." });
    }
  };

  return (
    <div>
      {/* Create Room Group Chat Card */}
      <section className="card">
        <h2 className="card-title">Create Room Group Chat</h2>
        <p className="card-subtitle">
          Set up a classroom for Grades 1–6 and assign one Teacher Adviser. Only unassigned teachers appear in the list.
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

        <form onSubmit={handleCreateRoom} className="form-stack">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 14,
            }}
          >
            <div className="field-group">
              <label className="field-label">Grade Level (1–6)</label>
              <select
                className="input-control"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={g}>
                    Grade {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Section Name</label>
              <input
                type="text"
                className="input-control"
                placeholder="e.g. Sampaguita"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">Assign Teacher Adviser</label>
              <SearchableDropdown
                options={availableTeacherOptions}
                value={adviserId}
                onChange={setAdviserId}
                placeholder="Click to pick or type teacher name..."
                emptyMessage="No unassigned teachers available."
              />
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Plus size={17} />
              <span>{creating ? "Creating Room..." : "Create Room Group Chat"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Active Rooms List */}
      <section className="card">
        <h2 className="card-title">Classroom Group Chats ({rooms.length})</h2>
        <p className="card-subtitle">
          Manage existing rooms, reassign advisers, or check how many parents are enrolled.
        </p>

        {loading ? (
          <div style={{ textAlign: "center", padding: 28 }}>
            <div className="spinner" style={{ margin: "0 auto" }} />
          </div>
        ) : rooms.length === 0 ? (
          <div style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
            <School size={32} style={{ color: "var(--brown-warm)", marginBottom: 8 }} />
            <p>No rooms created yet. Create your first classroom above!</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {rooms.map((room) => {
              const isEditing = editingRoomId === room._id;

              return (
                <div
                  key={room._id}
                  style={{
                    backgroundColor: "var(--cream)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "var(--radius-sm)",
                    padding: 16,
                  }}
                >
                  {!isEditing ? (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <strong style={{ fontSize: "1.02rem", color: "var(--brown-dark)" }}>
                            {room.roomName}
                          </strong>
                          <span className="role-pill">
                            <Users size={12} style={{ marginRight: 4 }} />
                            {room.parentCount} Parent(s)
                          </span>
                        </div>
                        <p style={{ fontSize: "0.86rem", color: "var(--text-muted)", marginTop: 4 }}>
                          Adviser:{" "}
                          <strong style={{ color: "var(--text-main)" }}>
                            {room.adviser ? room.adviser.fullName : "Unassigned"}
                          </strong>
                          {room.adviser?.email ? ` (${room.adviser.email})` : ""}
                        </p>
                      </div>

                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: "7px 12px", fontSize: "0.84rem" }}
                          onClick={() => startEditing(room)}
                        >
                          <Pencil size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline"
                          style={{ padding: "7px 12px", fontSize: "0.84rem" }}
                          onClick={() => handleDeleteRoom(room)}
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="form-stack">
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                          gap: 12,
                        }}
                      >
                        <div className="field-group">
                          <label className="field-label">Grade</label>
                          <select
                            className="input-control"
                            value={editForm.grade}
                            onChange={(e) => setEditForm({ ...editForm, grade: e.target.value })}
                          >
                            {[1, 2, 3, 4, 5, 6].map((g) => (
                              <option key={g} value={g}>
                                Grade {g}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="field-group">
                          <label className="field-label">Section</label>
                          <input
                            type="text"
                            className="input-control"
                            value={editForm.section}
                            onChange={(e) =>
                              setEditForm({ ...editForm, section: e.target.value })
                            }
                            required
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label">Teacher Adviser</label>
                          <SearchableDropdown
                            options={getEditTeacherOptions(room)}
                            value={editForm.adviserId}
                            onChange={(val) => setEditForm({ ...editForm, adviserId: val })}
                            placeholder="Search or select adviser..."
                          />
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-accent"
                          style={{ padding: "8px 14px", fontSize: "0.85rem" }}
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(room._id)}
                        >
                          <Check size={15} />
                          <span>{savingEdit ? "Saving..." : "Save Changes"}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: "8px 14px", fontSize: "0.85rem" }}
                          onClick={() => setEditingRoomId(null)}
                        >
                          <X size={15} />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}