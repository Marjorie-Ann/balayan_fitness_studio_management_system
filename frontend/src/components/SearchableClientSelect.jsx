import React, { useEffect, useRef, useState } from "react";

export default function SearchableClientSelect({
  clients = [],
  value = "",
  onChange,
  disabled = false,
  placeholder = "-- Select Client --",
  showQr = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedClient = clients.find(
    (c) => String(c.client_id) === String(value)
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const filteredClients = clients.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const text = [c.full_name, c.email, c.contact_number, c.qr_code]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return text.includes(q);
  });

  const handleSelect = (clientId) => {
    onChange(String(clientId));
    setIsOpen(false);
    setQuery("");
  };

  const displayLabel = selectedClient
    ? `${selectedClient.full_name}${
        showQr && selectedClient.qr_code ? ` (${selectedClient.qr_code})` : ""
      }`
    : placeholder;

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        style={{
          width: "100%",
          padding: "10px 12px",
          border: isOpen ? "1px solid #c59b27" : "1px solid #d4cfc3",
          borderRadius: "8px",
          fontSize: "14px",
          background: disabled ? "#f3f4f6" : "#ffffff",
          color: selectedClient ? "#18181b" : "#6b7280",
          cursor: disabled ? "not-allowed" : "pointer",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          textAlign: "left",
          boxSizing: "border-box",
          gap: "8px",
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {displayLabel}
        </span>
        <span style={{ fontSize: "11px", color: "#52525b", flexShrink: 0 }}>
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && !disabled && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            background: "#ffffff",
            border: "1px solid #d4cfc3",
            borderRadius: "8px",
            boxShadow: "0 8px 20px rgba(0,0,0,0.12)",
            zIndex: 1000,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "8px",
              borderBottom: "1px solid #ece8de",
              background: "#faf8f3",
              display: "flex",
              gap: "6px",
              alignItems: "center",
            }}
          >
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search client name or QR..."
              style={{
                width: "100%",
                padding: "7px 10px",
                border: "1px solid #d4cfc3",
                borderRadius: "6px",
                fontSize: "13px",
                color: "#18181b",
                background: "#ffffff",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                style={{
                  padding: "6px 8px",
                  background: "#ece8de",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "12px",
                  color: "#27272a",
                  cursor: "pointer",
                  fontWeight: "600",
                }}
              >
                ×
              </button>
            )}
          </div>

          <div style={{ maxHeight: "220px", overflowY: "auto" }}>
            {value && (
              <div
                onClick={() => handleSelect("")}
                style={{
                  padding: "8px 12px",
                  fontSize: "13px",
                  color: "#6b7280",
                  cursor: "pointer",
                  borderBottom: "1px solid #f4f1ea",
                }}
              >
                {placeholder}
              </div>
            )}

            {filteredClients.length === 0 ? (
              <div
                style={{
                  padding: "12px",
                  fontSize: "13px",
                  color: "#6b7280",
                  textAlign: "center",
                }}
              >
                No matching client found.
              </div>
            ) : (
              filteredClients.map((c) => {
                const isSelected = String(c.client_id) === String(value);
                return (
                  <div
                    key={c.client_id}
                    onClick={() => handleSelect(c.client_id)}
                    style={{
                      padding: "9px 12px",
                      fontSize: "13px",
                      cursor: "pointer",
                      background: isSelected ? "#fbf5e4" : "#ffffff",
                      color: "#18181b",
                      fontWeight: isSelected ? "700" : "500",
                      borderBottom: "1px solid #f4f1ea",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px",
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "#faf8f3";
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "#ffffff";
                    }}
                  >
                    <span>{c.full_name}</span>
                    {showQr && c.qr_code && (
                      <small style={{ color: "#785706", fontFamily: "monospace" }}>
                        {c.qr_code}
                      </small>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}