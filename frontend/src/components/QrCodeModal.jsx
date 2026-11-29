import React, { useEffect } from "react";

export default function QrCodeModal({ client, onClose }) {
  useEffect(() => {
    if (!client) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [client, onClose]);

  if (!client) return null;

  const handlePrint = () => {
    const win = window.open("", "_blank");
    win.document.write(`
      <html>
        <head><title>Client QR Code - ${client.full_name}</title></head>
        <body style="text-align:center;font-family:sans-serif;padding:40px;">
          <h2>Balayan Fitness Studio</h2>
          <h3>${client.full_name}</h3>
          <img src="${client.qr_code_image}" style="width:240px;height:240px;" />
          <p style="font-weight:bold;letter-spacing:1px;">${client.qr_code}</p>
        </body>
      </html>
    `);
    win.document.close();
    win.print();
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          background: "#fff",
          padding: "24px",
          borderRadius: "12px",
          width: "340px",
          textAlign: "center",
          boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
        }}
      >
        <button
          type="button"
          onClick={() => onClose()}
          aria-label="Close modal"
          style={{
            position: "absolute",
            top: "12px",
            right: "12px",
            width: "30px",
            height: "30px",
            borderRadius: "999px",
            border: "none",
            background: "#f3f4f6",
            color: "#111827",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          ✕
        </button>

        <h3 style={{ marginTop: 0, color: "#111827" }}>Client QR Code</h3>
        <p style={{ margin: "4px 0", fontWeight: "600", color: "#111827" }}>{client.full_name}</p>
        {client.qr_code_image && (
          <img
            src={client.qr_code_image}
            alt={client.qr_code}
            style={{ width: "200px", height: "200px", margin: "12px auto", display: "block" }}
          />
        )}
        <p style={{ background: "#f3f4f6", color: "#111827", padding: "8px", borderRadius: "6px", fontFamily: "monospace", fontWeight: "bold" }}>
          {client.qr_code}
        </p>
        <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginTop: "16px" }}>
          <button
            type="button"
            onClick={handlePrint}
            style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600" }}
          >
            Print QR
          </button>
          <button
            type="button"
            onClick={() => onClose()}
            style={{ padding: "8px 16px", background: "#e5e7eb", color: "#111827", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600" }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}