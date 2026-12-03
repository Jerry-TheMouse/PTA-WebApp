import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Trash2, Lock, Eye, EyeOff, LogOut, BellRing } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { apiRequest } from "../services/api";

const compressImageToBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Selected file is not a valid image."));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const base64 = canvas.toDataURL("image/jpeg", 0.78);
        resolve(base64);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
};

export default function ProfilePage() {
  const { user, logout, updateUserState } = useAuth();
  const { permissionState, pushStatusMsg, registerPushSubscription } = useNotifications();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState({ type: "", text: "" });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPass, setShowPass] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [passBusy, setPassBusy] = useState(false);
  const [passFeedback, setPassFeedback] = useState({ type: "", text: "" });

  const initials =
    `${user?.firstName?.[0] || ""}${user?.lastName?.[0] || ""}`.toUpperCase() || "U";

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoFeedback({ type: "", text: "" });
    setPhotoBusy(true);

    try {
      const compressedBase64 = await compressImageToBase64(file);
      const data = await apiRequest("/auth/profile-photo", {
        method: "PUT",
        body: JSON.stringify({ profilePhoto: compressedBase64 }),
      });

      updateUserState(data.user);
      setPhotoFeedback({ type: "success", text: data.message });
    } catch (err) {
      setPhotoFeedback({ type: "error", text: err.message || "Failed to upload photo." });
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoFeedback({ type: "", text: "" });
    setPhotoBusy(true);

    try {
      const data = await apiRequest("/auth/profile-photo", {
        method: "PUT",
        body: JSON.stringify({ profilePhoto: "" }),
      });

      updateUserState(data.user);
      setPhotoFeedback({ type: "success", text: "Profile photo permanently deleted." });
    } catch (err) {
      setPhotoFeedback({ type: "error", text: err.message || "Failed to remove photo." });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPassFeedback({ type: "", text: "" });

    if (passwordForm.newPassword.length < 6) {
      setPassFeedback({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPassFeedback({ type: "error", text: "New password and confirm password do not match." });
      return;
    }

    setPassBusy(true);
    try {
      const data = await apiRequest("/auth/password", {
        method: "PUT",
        body: JSON.stringify(passwordForm),
      });

      setPassFeedback({ type: "success", text: data.message });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      setPassFeedback({ type: "error", text: err.message || "Failed to change password." });
    } finally {
      setPassBusy(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div>
      {/* Profile Details & Photo Card */}
      <section className="card">
        <h2 className="card-title">My Profile</h2>
        <p className="card-subtitle">
          Manage your profile photo and view your school account information.
        </p>

        {photoFeedback.text && (
          <div
            className={`alert-box ${
              photoFeedback.type === "error" ? "alert-error" : "alert-success"
            }`}
          >
            {photoFeedback.text}
          </div>
        )}

        <div className="profile-header-row">
          <div className="avatar-circle" style={{ width: 84, height: 84, fontSize: "1.6rem" }}>
            {user?.profilePhoto ? (
              <img src={user.profilePhoto} alt={user.fullName} />
            ) : (
              initials
            )}
          </div>

          <div style={{ flex: 1, minWidth: 200 }}>
            <h3 style={{ fontSize: "1.15rem", color: "var(--brown-dark)", marginBottom: 6 }}>
              {user?.fullName}
            </h3>
            <span className="role-pill">{user?.role}</span>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handlePhotoChange}
              />
              <button
                type="button"
                className="btn btn-primary"
                disabled={photoBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera size={16} />
                <span>{photoBusy ? "Saving..." : "Change Photo"}</span>
              </button>

              {user?.profilePhoto && (
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  disabled={photoBusy}
                  onClick={handleRemovePhoto}
                >
                  <Trash2 size={16} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="profile-info-grid">
          <div className="info-tile">
            <div className="info-tile-label">Email Address</div>
            <div className="info-tile-value">{user?.email}</div>
          </div>

          {user?.role !== "admin" && (
            <div className="info-tile">
              <div className="info-tile-label">Assigned Classroom</div>
              <div className="info-tile-value">
                {user?.assignedRoom?.roomName || "Not assigned yet"}
              </div>
            </div>
          )}

          {user?.role === "parent" && (
            <div className="info-tile">
              <div className="info-tile-label">Student / Child Name</div>
              <div className="info-tile-value">
                {user?.student?.fullName || "Not recorded"}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Device Notifications & Push Alerts Card */}
      <section className="card">
        <h2 className="card-title">Device Notifications</h2>
        <p className="card-subtitle">
          Enable push alerts with sound and vibration on this phone or browser for new announcements and group messages.
        </p>

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-accent"
            onClick={() => registerPushSubscription(true)}
          >
            <BellRing size={16} />
            <span>
              {permissionState === "granted"
                ? "Refresh Device Push Registration"
                : "Enable Device Notifications"}
            </span>
          </button>

          <span className="role-pill">Permission: {permissionState}</span>
        </div>

        {pushStatusMsg && (
          <p style={{ marginTop: 10, fontSize: "0.84rem", color: "var(--text-muted)" }}>
            {pushStatusMsg}
          </p>
        )}
      </section>

      {/* Change Password Card */}
      <section className="card">
        <h2 className="card-title">Change Password</h2>
        <p className="card-subtitle">
          Enter your recent password, then choose a new password (at least 6 characters).
        </p>

        {passFeedback.text && (
          <div
            className={`alert-box ${
              passFeedback.type === "error" ? "alert-error" : "alert-success"
            }`}
          >
            {passFeedback.text}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="form-stack" style={{ maxWidth: 440 }}>
          <div className="field-group">
            <label className="field-label" htmlFor="current-pass">
              Recent Password
            </label>
            <div className="password-wrapper">
              <input
                id="current-pass"
                type={showPass.current ? "text" : "password"}
                className="input-control"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                }
                required
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowPass((p) => ({ ...p, current: !p.current }))}
              >
                {showPass.current ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="new-pass">
              New Password
            </label>
            <div className="password-wrapper">
              <input
                id="new-pass"
                type={showPass.next ? "text" : "password"}
                className="input-control"
                placeholder="Minimum 6 characters"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                }
                required
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowPass((p) => ({ ...p, next: !p.next }))}
              >
                {showPass.next ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="confirm-pass">
              Confirm New Password
            </label>
            <div className="password-wrapper">
              <input
                id="confirm-pass"
                type={showPass.confirm ? "text" : "password"}
                className="input-control"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                }
                required
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowPass((p) => ({ ...p, confirm: !p.confirm }))}
              >
                {showPass.confirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-accent" disabled={passBusy}>
              <Lock size={16} />
              <span>{passBusy ? "Updating..." : "Update Password"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Tiny Logout Button */}
      <div className="profile-footer-logout">
        <button type="button" className="btn-tiny-logout" onClick={handleLogout}>
          <LogOut size={13} />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );
}