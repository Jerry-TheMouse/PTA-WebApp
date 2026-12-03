import { useState } from "react";
import { Download, Smartphone, Share, PlusSquare, MoreVertical, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { usePWA } from "../context/PWAContext";

export default function InstallAppPrompt() {
  const { canNativeInstall, isInstalled, platform, triggerInstallPrompt } = usePWA();
  const [showGuide, setShowGuide] = useState(false);

  // Hide prompt if already installed as a standalone app
  if (isInstalled) {
    return (
      <div
        style={{
          marginTop: 18,
          padding: "10px 14px",
          borderRadius: "var(--radius-sm)",
          backgroundColor: "var(--accent-teal-soft)",
          color: "var(--accent-teal)",
          fontSize: "0.82rem",
          fontWeight: 600,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
        }}
      >
        <CheckCircle2 size={16} />
        <span>PTA App Installed</span>
      </div>
    );
  }

  return (
    <div
      style={{
        marginTop: 20,
        padding: "14px 16px",
        borderRadius: "var(--radius-md)",
        backgroundColor: "var(--cream)",
        border: "1px solid var(--border-color)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: "var(--brown-dark)",
            color: "var(--white)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Smartphone size={18} />
        </div>

        <div style={{ flex: 1 }}>
          <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--brown-dark)" }}>
            Install PTA App
          </div>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
            Add to your Home Screen for quick access &amp; push alerts
          </div>
        </div>
      </div>

      {/* Case 1: Browser supports official native PWA install prompt */}
      {canNativeInstall ? (
        <button
          type="button"
          className="btn btn-accent"
          style={{ width: "100%", marginTop: 12 }}
          onClick={triggerInstallPrompt}
        >
          <Download size={17} />
          <span>Install PTA App</span>
        </button>
      ) : (
        /* Case 2: Browser does not fire beforeinstallprompt (e.g., iPhone Safari) -> Show real instructions, NEVER a fake download button */
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ width: "100%", fontSize: "0.84rem", padding: "9px 12px" }}
            onClick={() => setShowGuide((prev) => !prev)}
          >
            <span>
              {showGuide ? "Hide Installation Steps" : "How to Install on Your Phone"}
            </span>
            {showGuide ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showGuide && (
            <div
              style={{
                marginTop: 10,
                padding: 12,
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--white)",
                border: "1px solid var(--border-color)",
                fontSize: "0.81rem",
                lineHeight: 1.55,
                color: "var(--text-main)",
              }}
            >
              {platform === "ios" ? (
                <div>
                  <strong style={{ color: "var(--brown-dark)", display: "block", marginBottom: 4 }}>
                    iPhone / iPad (Safari):
                  </strong>
                  <ol style={{ paddingLeft: 18 }}>
                    <li>
                      Tap the <strong>Share</strong> icon{" "}
                      <Share size={13} style={{ verticalAlign: "middle" }} /> at the bottom of
                      Safari.
                    </li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>{" "}
                      <PlusSquare size={13} style={{ verticalAlign: "middle" }} />.
                    </li>
                    <li>
                      Tap <strong>Add</strong> in the top-right corner.
                    </li>
                  </ol>
                </div>
              ) : (
                <div>
                  <strong style={{ color: "var(--brown-dark)", display: "block", marginBottom: 6 }}>
                    Android (Chrome / Edge):
                  </strong>
                  <ol style={{ paddingLeft: 18, marginBottom: 10 }}>
                    <li>
                      Tap the browser menu{" "}
                      <MoreVertical size={13} style={{ verticalAlign: "middle" }} /> in the
                      top-right corner.
                    </li>
                    <li>
                      Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </li>
                  </ol>

                  <strong style={{ color: "var(--brown-dark)", display: "block", marginBottom: 4 }}>
                    iPhone / iPad (Safari):
                  </strong>
                  <ol style={{ paddingLeft: 18 }}>
                    <li>
                      Tap <strong>Share</strong>{" "}
                      <Share size={13} style={{ verticalAlign: "middle" }} /> at the bottom bar.
                    </li>
                    <li>
                      Select <strong>Add to Home Screen</strong>{" "}
                      <PlusSquare size={13} style={{ verticalAlign: "middle" }} /> and tap{" "}
                      <strong>Add</strong>.
                    </li>
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}