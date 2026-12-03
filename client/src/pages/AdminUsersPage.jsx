import { useEffect, useState } from "react";
import {
  UserPlus,
  Search,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { apiRequest } from "../services/api";
import SearchableDropdown from "../components/SearchableDropdown";

export default function AdminUsersPage() {
  // Create Account Form State
  const [createRole, setCreateRole] = useState("teacher");
  const [formData, setFormData] = useState({
    firstName: "",
    middleInitial: "",
    lastName: "",
    email: "",
    password: "",
    assignedRoomId: "",
    studentFirstName: "",
    studentLastName: "",
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // Rooms list for Parent room assignment dropdown
  const [rooms, setRooms] = useState([]);

  // Manage Users List & Load Management (10 per page)
  const [activeTab, setActiveTab] = useState("teacher");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Inline Edit User State
  const [editingUserId, setEditingUserId] = useState(null);
  const [editForm, setEditForm] = useState({
    firstName: "",
    middleInitial: "",
    lastName: "",
    email: "",
    password: "",
    assignedRoomId: "",
    studentFirstName: "",
    studentLastName: "",
  });
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadRooms = async () => {
    try {
      const data = await apiRequest("/admin/rooms");
      setRooms(data.rooms || []);
    } catch (err) {
      console.error("Failed to load rooms:", err);
    }
  };

  const loadUsers = async (targetRole = activeTab, targetPage = page, targetSearch = searchQuery) => {
    setLoadingUsers(true);
    try {
      const params = new URLSearchParams({
        role: targetRole,
        page: String(targetPage),
        limit: "10",
        search: targetSearch,
      });
      const data = await apiRequest(`/admin/users?${params.toString()}`);
      setUsers(data.users || []);
      setTotalPages(data.totalPages || 1);
      setTotalUsers(data.total || 0);
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to load accounts." });
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, []);

  useEffect(() => {
    loadUsers(activeTab, page, searchQuery);
  }, [activeTab, page]);

  const roomOptions = rooms.map((r) => ({
    value: r._id,
    label: r.roomName,
    sublabel: r.adviser ? `Adviser: ${r.adviser.fullName}` : "No adviser assigned yet",
  }));

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });

    if (formData.password.length < 6) {
      setFeedback({ type: "error", text: "Password must be at least 6 characters long." });
      return;
    }

    setCreating(true);
    try {
      const data = await apiRequest("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          role: createRole,
          ...formData,
        }),
      });

      setFeedback({ type: "success", text: data.message });
      setFormData({
        firstName: "",
        middleInitial: "",
        lastName: "",
        email: "",
        password: "",
        assignedRoomId: "",
        studentFirstName: "",
        studentLastName: "",
      });

      setActiveTab(createRole);
      setPage(1);
      await loadUsers(createRole, 1, searchQuery);
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to create account." });
    } finally {
      setCreating(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadUsers(activeTab, 1, searchQuery);
  };

  const startEditing = (u) => {
    setEditingUserId(u._id);
    setShowEditPassword(false);
    setEditForm({
      firstName: u.firstName || "",
      middleInitial: u.middleInitial || "",
      lastName: u.lastName || "",
      email: u.email || "",
      password: "",
      assignedRoomId: u.assignedRoom?._id || "",
      studentFirstName: u.student?.firstName || "",
      studentLastName: u.student?.lastName || "",
    });
  };

  const handleSaveEdit = async (userId) => {
    setFeedback({ type: "", text: "" });
    setSavingEdit(true);

    try {
      const data = await apiRequest(`/admin/users/${userId}`, {
        method: "PUT",
        body: JSON.stringify(editForm),
      });

      setFeedback({ type: "success", text: data.message });
      setEditingUserId(null);
      await loadUsers(activeTab, page, searchQuery);
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to update user." });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Permanently delete ${u.fullName}'s account?`)) return;

    try {
      const data = await apiRequest(`/admin/users/${u._id}`, { method: "DELETE" });
      setFeedback({ type: "success", text: data.message });
      await Promise.all([loadUsers(activeTab, page, searchQuery), loadRooms()]);
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to delete user." });
    }
  };

  return (
    <div>
      {/* Create Account Section */}
      <section className="card">
        <h2 className="card-title">Create Teacher or Parent Account</h2>
        <p className="card-subtitle">
          Create login credentials for school staff and parents. Passwords must be at least 6 characters.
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

        {/* Role Selector Tabs */}
        <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
          <button
            type="button"
            className={`btn ${createRole === "teacher" ? "btn-primary" : "btn-outline"}`}
            onClick={() => setCreateRole("teacher")}
          >
            Teacher Account
          </button>
          <button
            type="button"
            className={`btn ${createRole === "parent" ? "btn-primary" : "btn-outline"}`}
            onClick={() => setCreateRole("parent")}
          >
            Parent Account
          </button>
        </div>

        <form onSubmit={handleCreateUser} className="form-stack">
          {/* Name Row: First Name, M.I., Last Name */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 90px 1fr",
              gap: 12,
            }}
          >
            <div className="field-group">
              <label className="field-label">First Name</label>
              <input
                type="text"
                className="input-control"
                placeholder="e.g. Maria"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">M.I.</label>
              <input
                type="text"
                maxLength={1}
                className="input-control"
                placeholder="S"
                style={{ textTransform: "uppercase" }}
                value={formData.middleInitial}
                onChange={(e) =>
                  setFormData({ ...formData, middleInitial: e.target.value.toUpperCase() })
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label">Last Name</label>
              <input
                type="text"
                className="input-control"
                placeholder="e.g. Santos"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                required
              />
            </div>
          </div>

          {/* Email & Password Row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 12,
            }}
          >
            <div className="field-group">
              <label className="field-label">Email Address</label>
              <input
                type="email"
                className="input-control"
                placeholder="name@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">Password (min 6 characters)</label>
              <div className="password-wrapper">
                <input
                  type={showCreatePassword ? "text" : "password"}
                  className="input-control"
                  placeholder="At least 6 characters"
                  minLength={6}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                />
                <button
                  type="button"
                  className="eye-btn"
                  onClick={() => setShowCreatePassword((p) => !p)}
                >
                  {showCreatePassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          </div>

          {/* Parent-Specific Fields: Assign Room + Student First & Last Name */}
          {createRole === "parent" && (
            <div
              style={{
                backgroundColor: "var(--cream)",
                border: "1px solid var(--border-color)",
                borderRadius: "var(--radius-sm)",
                padding: 16,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div className="field-group">
                <label className="field-label">Assign Classroom Group Chat</label>
                <SearchableDropdown
                  options={roomOptions}
                  value={formData.assignedRoomId}
                  onChange={(val) => setFormData({ ...formData, assignedRoomId: val })}
                  placeholder="Click to select or type Grade / Section..."
                  emptyMessage="No rooms created yet. Create a room first."
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 12,
                }}
              >
                <div className="field-group">
                  <label className="field-label">Student / Child First Name</label>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="e.g. Juan"
                    value={formData.studentFirstName}
                    onChange={(e) =>
                      setFormData({ ...formData, studentFirstName: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="field-group">
                  <label className="field-label">Student / Child Last Name</label>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="e.g. Santos"
                    value={formData.studentLastName}
                    onChange={(e) =>
                      setFormData({ ...formData, studentLastName: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <button type="submit" className="btn btn-accent" disabled={creating}>
              <UserPlus size={17} />
              <span>
                {creating
                  ? "Creating Account..."
                  : `Create ${createRole === "teacher" ? "Teacher" : "Parent"} Account`}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Manage Accounts Directory (CRUD + Pagination) */}
      <section className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h2 className="card-title">
              Manage {activeTab === "teacher" ? "Teachers" : "Parents"} ({totalUsers})
            </h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Showing 10 accounts per page for fast loading.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className={`btn ${activeTab === "teacher" ? "btn-primary" : "btn-outline"}`}
              style={{ padding: "8px 14px", fontSize: "0.85rem" }}
              onClick={() => {
                setActiveTab("teacher");
                setPage(1);
                setEditingUserId(null);
              }}
            >
              Teachers
            </button>
            <button
              type="button"
              className={`btn ${activeTab === "parent" ? "btn-primary" : "btn-outline"}`}
              style={{ padding: "8px 14px", fontSize: "0.85rem" }}
              onClick={() => {
                setActiveTab("parent");
                setPage(1);
                setEditingUserId(null);
              }}
            >
              Parents
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          style={{ display: "flex", gap: 8, marginBottom: 16 }}
        >
          <input
            type="text"
            className="input-control"
            placeholder={
              activeTab === "teacher"
                ? "Search teacher by name or email..."
                : "Search parent by name, email, or child's name..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Search size={16} />
            <span>Search</span>
          </button>
        </form>

        {loadingUsers ? (
          <div style={{ textAlign: "center", padding: 28 }}>
            <div className="spinner" style={{ margin: "0 auto" }} />
          </div>
        ) : users.length === 0 ? (
          <p style={{ textAlign: "center", padding: 24, color: "var(--text-muted)" }}>
            No {activeTab} accounts found.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {users.map((u) => {
              const isEditing = editingUserId === u._id;

              return (
                <div
                  key={u._id}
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
                        <strong style={{ fontSize: "1rem", color: "var(--brown-dark)" }}>
                          {u.fullName}
                        </strong>
                        <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", marginTop: 2 }}>
                          {u.email}
                        </p>

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                          <span className="role-pill">
                            {u.assignedRoom?.roomName || "No Room Assigned"}
                          </span>

                          {u.role === "parent" && (
                            <span
                              className="role-pill"
                              style={{
                                backgroundColor: "var(--cream-dark)",
                                color: "var(--brown-dark)",
                              }}
                            >
                              Child: {u.student?.fullName || "N/A"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: "7px 12px", fontSize: "0.84rem" }}
                          onClick={() => startEditing(u)}
                        >
                          <Pencil size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline"
                          style={{ padding: "7px 12px", fontSize: "0.84rem" }}
                          onClick={() => handleDeleteUser(u)}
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
                          gridTemplateColumns: "1fr 80px 1fr",
                          gap: 10,
                        }}
                      >
                        <div className="field-group">
                          <label className="field-label">First Name</label>
                          <input
                            type="text"
                            className="input-control"
                            value={editForm.firstName}
                            onChange={(e) =>
                              setEditForm({ ...editForm, firstName: e.target.value })
                            }
                            required
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label">M.I.</label>
                          <input
                            type="text"
                            maxLength={1}
                            className="input-control"
                            value={editForm.middleInitial}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                middleInitial: e.target.value.toUpperCase(),
                              })
                            }
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label">Last Name</label>
                          <input
                            type="text"
                            className="input-control"
                            value={editForm.lastName}
                            onChange={(e) =>
                              setEditForm({ ...editForm, lastName: e.target.value })
                            }
                            required
                          />
                        </div>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                          gap: 10,
                        }}
                      >
                        <div className="field-group">
                          <label className="field-label">Email Address</label>
                          <input
                            type="email"
                            className="input-control"
                            value={editForm.email}
                            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                            required
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label">New Password (leave blank to keep)</label>
                          <div className="password-wrapper">
                            <input
                              type={showEditPassword ? "text" : "password"}
                              className="input-control"
                              placeholder="Min 6 chars (optional)"
                              value={editForm.password}
                              onChange={(e) =>
                                setEditForm({ ...editForm, password: e.target.value })
                              }
                            />
                            <button
                              type="button"
                              className="eye-btn"
                              onClick={() => setShowEditPassword((p) => !p)}
                            >
                              {showEditPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {u.role === "parent" && (
                        <>
                          <div className="field-group">
                            <label className="field-label">Assigned Room</label>
                            <SearchableDropdown
                              options={roomOptions}
                              value={editForm.assignedRoomId}
                              onChange={(val) =>
                                setEditForm({ ...editForm, assignedRoomId: val })
                              }
                              placeholder="Select or search room..."
                            />
                          </div>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                              gap: 10,
                            }}
                          >
                            <div className="field-group">
                              <label className="field-label">Student First Name</label>
                              <input
                                type="text"
                                className="input-control"
                                value={editForm.studentFirstName}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, studentFirstName: e.target.value })
                                }
                              />
                            </div>

                            <div className="field-group">
                              <label className="field-label">Student Last Name</label>
                              <input
                                type="text"
                                className="input-control"
                                value={editForm.studentLastName}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, studentLastName: e.target.value })
                                }
                              />
                            </div>
                          </div>
                        </>
                      )}

                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-accent"
                          style={{ padding: "8px 14px", fontSize: "0.85rem" }}
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(u._id)}
                        >
                          <Check size={15} />
                          <span>{savingEdit ? "Saving..." : "Save Changes"}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: "8px 14px", fontSize: "0.85rem" }}
                          onClick={() => setEditingUserId(null)}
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

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 18,
              paddingTop: 14,
              borderTop: "1px solid var(--border-color)",
            }}
          >
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: "7px 12px", fontSize: "0.84rem" }}
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={16} />
              <span>Previous</span>
            </button>

            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)", fontWeight: 600 }}>
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: "7px 12px", fontSize: "0.84rem" }}
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}