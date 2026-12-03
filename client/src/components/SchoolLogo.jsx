import { useState } from "react";

export default function SchoolLogo({ className = "school-logo-box", fallbackClass = "school-logo-fallback" }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={className}>
      {!imgError ? (
        <img
          src="/PTAlogo.png"
          alt="Lamion Walking (ANNEX) Primary School Logo"
          onError={() => setImgError(true)}
        />
      ) : (
        <span className={fallbackClass}>LW</span>
      )}
    </div>
  );
}