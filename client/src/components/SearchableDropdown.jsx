import { useEffect, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

/**
 * Reusable searchable combobox:
 * - Click to open and browse all options
 * - Type to filter options live by label or sublabel
 * - Supports clearing selection when allowClear is true
 */
export default function SearchableDropdown({
  options = [],
  value = "",
  onChange,
  placeholder = "Select or type to search...",
  emptyMessage = "No matching items found.",
  allowClear = true,
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);

  const selectedOption = options.find((opt) => opt.value === value) || null;

  // Keep input text synced with selected item when dropdown closes
  useEffect(() => {
    if (!isOpen) {
      setQuery(selectedOption ? selectedOption.label : "");
    }
  }, [isOpen, selectedOption]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filteredOptions = options.filter((opt) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const matchLabel = opt.label.toLowerCase().includes(q);
    const matchSub = opt.sublabel ? opt.sublabel.toLowerCase().includes(q) : false;
    return matchLabel || matchSub;
  });

  const handleOpen = () => {
    if (disabled) return;
    setIsOpen(true);
    setQuery("");
  };

  const handleSelect = (optValue) => {
    onChange(optValue);
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange("");
    setQuery("");
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      <div
        onClick={handleOpen}
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
        }}
      >
        <Search
          size={16}
          style={{
            position: "absolute",
            left: 12,
            color: "var(--text-muted)",
            pointerEvents: "none",
          }}
        />
        <input
          type="text"
          className="input-control"
          style={{
            paddingLeft: 36,
            paddingRight: allowClear && value ? 62 : 36,
            cursor: disabled ? "not-allowed" : "text",
          }}
          placeholder={placeholder}
          value={isOpen ? query : selectedOption ? selectedOption.label : ""}
          onFocus={handleOpen}
          onChange={(e) => {
            setIsOpen(true);
            setQuery(e.target.value);
          }}
          disabled={disabled}
        />

        {allowClear && value && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            title="Clear selection"
            style={{
              position: "absolute",
              right: 32,
              background: "none",
              border: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: 4,
            }}
          >
            <X size={15} />
          </button>
        )}

        <ChevronDown
          size={17}
          style={{
            position: "absolute",
            right: 11,
            color: "var(--text-muted)",
            pointerEvents: "none",
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.15s",
          }}
        />
      </div>

      {isOpen && !disabled && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            maxHeight: 220,
            overflowY: "auto",
            backgroundColor: "var(--white)",
            border: "1.5px solid var(--brown-light)",
            borderRadius: "var(--radius-sm)",
            boxShadow: "var(--shadow-md)",
            zIndex: 60,
          }}
        >
          {filteredOptions.length === 0 ? (
            <div style={{ padding: "12px 14px", fontSize: "0.86rem", color: "var(--text-muted)" }}>
              {emptyMessage}
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelect(opt.value)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "10px 14px",
                    border: "none",
                    borderBottom: "1px solid var(--cream-dark)",
                    backgroundColor: isSelected ? "var(--accent-teal-soft)" : "var(--white)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.9rem",
                      fontWeight: isSelected ? 700 : 600,
                      color: isSelected ? "var(--accent-teal)" : "var(--brown-dark)",
                    }}
                  >
                    {opt.label}
                  </span>
                  {opt.sublabel && (
                    <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                      {opt.sublabel}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}