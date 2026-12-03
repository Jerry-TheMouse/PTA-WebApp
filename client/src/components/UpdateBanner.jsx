import { RefreshCw } from "lucide-react";
import { usePWA } from "../context/PWAContext";

export default function UpdateBanner() {
  const { hasUpdate, applyAppUpdate } = usePWA();

  if (!hasUpdate) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 74,
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 24px)",
        maxWidth: 440,
        backgroundColor: "var(--brown-dark)",
        color: "var(--white)",
        padding: "12px 16px",
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--shadow-md)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        zIndex: 90,
      }}
    >
      <div style={{ fontSize: "0.84rem" }}>
        <strong>New App Update Ready</strong>
        <div style={{ fontSize: "0.75rem", color: "var(--brown-light)" }}>
          Tap to load the latest version.
        </div>
      </div>

      <button
        type="button"
        className="btn btn-accent"
        style={{ padding: "7px 12px", fontSize: "0.8rem", flexShrink: 0 }}
        onClick={applyAppUpdate}
      >
        <RefreshCw size={14} />
        <span>Update</span>
      </button>
    </div>
  );
}