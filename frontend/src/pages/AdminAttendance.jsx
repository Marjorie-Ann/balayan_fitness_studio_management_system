import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function AdminAttendance() {
  const [qrInput, setQrInput] = useState("");
  const [selectedDate, setSelectedDate] = useState(getTodayString());
  const [searchLog, setSearchLog] = useState("");
  const [logs, setLogs] = useState([]);
  const [todayCount, setTodayCount] = useState(0);
  const [scanResult, setScanResult] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [processing, setProcessing] = useState(false);

  const scannerRef = useRef(null);
  const lastScannedRef = useRef({ code: "", time: 0 });

  const fetchLogs = async (date = selectedDate) => {
    try {
      const url = date
        ? `[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/attendance?date=${encodeURIComponent(date)}`
        : "[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/attendance";
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) {
        const list = Array.isArray(data) ? data : data.data || [];
        setLogs(list);
      }

      const summaryRes = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/dashboard-summary");
      const summaryData = await summaryRes.json();
      if (summaryRes.ok && summaryData.data) {
        setTodayCount(summaryData.data.todayAttendance ?? 0);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchLogs(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    Html5Qrcode.getCameras()
      .then((devices) => {
        if (devices && devices.length > 0) {
          setCameras(devices);
          setSelectedCameraId(devices[0].id);
        }
      })
      .catch(() => {});

    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  const submitQrCode = async (rawCode) => {
    const cleanCode = String(rawCode || "").trim();
    if (!cleanCode || processing) return;

    const now = Date.now();
    if (
      lastScannedRef.current.code === cleanCode &&
      now - lastScannedRef.current.time < 3000
    ) {
      return;
    }
    lastScannedRef.current = { code: cleanCode, time: now };

    setProcessing(true);
    try {
      const res = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/attendance/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qr_code: cleanCode }),
      });
      const data = await res.json();

      if (res.ok) {
        setScanResult({
          allowed: true,
          message: data.message || "Valid active membership. Check-in recorded!",
          client: data.data || null,
        });
        setQrInput("");
        fetchLogs(selectedDate);
      } else {
        setScanResult({
          allowed: false,
          message: data.message || "Membership expired or invalid QR code.",
          client: data.data || null,
        });
      }
    } catch (err) {
      setScanResult({
        allowed: false,
        message: "Cannot connect to server to verify QR code.",
      });
    } finally {
      setProcessing(false);
    }
  };

  const startCamera = async () => {
    setCameraError("");
    try {
      if (scannerRef.current) {
        await scannerRef.current.stop().catch(() => {});
        scannerRef.current.clear();
      }

      // I-lock sa QR_CODE format lang + native BarcodeDetector para mas mabilis at accurate
      const html5QrCode = new Html5Qrcode("admin-qr-reader", {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      scannerRef.current = html5QrCode;

      const cameraConfig = selectedCameraId
        ? { deviceId: { exact: selectedCameraId } }
        : { facingMode: "environment" };

      await html5QrCode.start(
        cameraConfig,
        {
          fps: 15,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const size = Math.max(180, Math.floor(minEdge * 0.78));
            return { width: size, height: size };
          },
        },
        (decodedText) => {
          submitQrCode(decodedText);
        },
        () => {}
      );

      setCameraActive(true);
    } catch (err) {
      setCameraError(
        "Camera permission blocked or no camera detected. Allow camera access in your browser or use Manual QR Entry."
      );
      setCameraActive(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch (err) {
        console.error(err);
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    lastScannedRef.current = { code: "", time: 0 };
    submitQrCode(qrInput);
  };

  const filteredLogs = logs.filter((log) => {
    const q = searchLog.trim().toLowerCase();
    if (!q) return true;
    return [log.full_name, log.qr_code, log.time_in, String(log.attendance_date || "")]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  return (
    <div>
      {/* Scoped CSS: object-fit contain para hindi maputol ang gilid ng QR code */}
      <style>{`
        #admin-qr-reader {
          position: relative !important;
          width: 100% !important;
          height: 300px !important;
          overflow: hidden !important;
          border-radius: 10px !important;
          background: #111827 !important;
        }
        #admin-qr-reader video {
          width: 100% !important;
          height: 100% !important;
          object-fit: contain !important;
          border-radius: 10px !important;
          display: block !important;
        }
        #admin-qr-reader img,
        #admin-qr-reader__dashboard {
          display: none !important;
        }
      `}</style>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "24px" }}>QR Code Attendance Scanner</h1>
          <p style={{ margin: "4px 0 0", color: "#6b7280" }}>
            Scan client QR code to verify active membership and record check-in
          </p>
        </div>
        <div style={{ background: "#eff6ff", color: "#1d4ed8", padding: "10px 16px", borderRadius: "10px", fontWeight: "700", fontSize: "14px" }}>
          Today's Dashboard Attendance: {todayCount}
        </div>
      </div>

      {/* Scan Result Alert Banner (ACCESS GRANTED / ACCESS DENIED) */}
      {scanResult && (
        <div
          style={{
            padding: "16px 20px",
            borderRadius: "12px",
            marginBottom: "20px",
            background: scanResult.allowed ? "#dcfce7" : "#fee2e2",
            border: `2px solid ${scanResult.allowed ? "#16a34a" : "#dc2626"}`,
            color: scanResult.allowed ? "#14532d" : "#7f1d1d",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div>
            <div style={{ fontSize: "18px", fontWeight: "800", letterSpacing: "0.5px" }}>
              {scanResult.allowed ? "✅ ACCESS GRANTED" : "⛔ ACCESS DENIED"}
            </div>
            <div style={{ fontSize: "14px", marginTop: "4px", fontWeight: "600" }}>
              {scanResult.message}
            </div>
            {scanResult.client?.full_name && (
              <div style={{ fontSize: "13px", marginTop: "4px" }}>
                Client: <strong>{scanResult.client.full_name}</strong>
                {scanResult.client.membership_type ? ` • Plan: ${scanResult.client.membership_type}` : ""}
                {scanResult.client.expiration_date
                  ? ` • Exp: ${String(scanResult.client.expiration_date).slice(0, 10)}`
                  : ""}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setScanResult(null)}
            style={{
              padding: "6px 12px",
              background: "rgba(0,0,0,0.08)",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Camera & Manual Scanner Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", marginBottom: "20px" }}>
        {/* Live Camera Box */}
        <div style={cardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", gap: "8px", flexWrap: "wrap" }}>
            <h3 style={{ margin: 0 }}>Live Camera QR Scanner</h3>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              {cameras.length > 1 && !cameraActive && (
                <select
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  style={{ ...inputStyle, padding: "6px 8px", fontSize: "12px" }}
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}
              {!cameraActive ? (
                <button type="button" onClick={startCamera} style={btnGreen}>
                  Start Camera
                </button>
              ) : (
                <button type="button" onClick={stopCamera} style={btnRed}>
                  Stop Camera
                </button>
              )}
            </div>
          </div>

          {cameraError && (
            <div style={{ background: "#fef3c7", color: "#92400e", padding: "10px", borderRadius: "8px", fontSize: "13px", marginBottom: "10px" }}>
              {cameraError}
            </div>
          )}

          <div style={{ position: "relative", width: "100%", height: "300px", borderRadius: "10px", overflow: "hidden", background: "#111827" }}>
            <div id="admin-qr-reader" />
            {!cameraActive && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#9ca3af",
                  fontSize: "13px",
                  padding: "20px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: "28px", marginBottom: "8px" }}>📷</div>
                <div>Click <strong>Start Camera</strong> and point the client's QR code inside this frame.</div>
              </div>
            )}
          </div>
        </div>

        {/* Manual / USB Scanner Input */}
        <div style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Manual / USB Scanner Check-In</h3>
          <p style={{ fontSize: "13px", color: "#6b7280", marginTop: 0 }}>
            Type or scan the client's QR code string below to verify membership status and record attendance:
          </p>
          <form onSubmit={handleManualSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <input
              style={inputStyle}
              type="text"
              placeholder="e.g. BFS-CLT-..."
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              required
            />
            <button type="submit" disabled={processing} style={btnPrimary}>
              {processing ? "Verifying..." : "Verify & Check In"}
            </button>
          </form>

          <div style={{ marginTop: "18px", padding: "12px", background: "#f9fafb", borderRadius: "8px", fontSize: "12px", color: "#4b5563", lineHeight: "1.6" }}>
            <strong>How Verification Works:</strong>
            <div>• <strong>Active Membership:</strong> Grants entry, logs Time In, and increments Dashboard Attendance.</div>
            <div>• <strong>Expired / No Membership:</strong> Triggers <strong>ACCESS DENIED</strong> and blocks entry.</div>
          </div>
        </div>
      </div>

      {/* Attendance Logs Table */}
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px", flexWrap: "wrap" }}>
          <div>
            <h3 style={{ margin: 0 }}>Attendance Logs</h3>
            <small style={{ color: "#6b7280" }}>Showing {filteredLogs.length} record(s)</small>
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="text"
              style={{ ...inputStyle, width: "220px" }}
              placeholder="Search client or QR..."
              value={searchLog}
              onChange={(e) => setSearchLog(e.target.value)}
            />
            <input
              type="date"
              style={inputStyle}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                style={{ padding: "10px 12px", background: "#e5e7eb", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "13px" }}
              >
                Show All
              </button>
            )}
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                <th style={thTd}>Date</th>
                <th style={thTd}>Time In</th>
                <th style={thTd}>Client Name</th>
                <th style={thTd}>QR Code</th>
                <th style={thTd}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log) => (
                <tr key={log.attendance_id} style={{ borderTop: "1px solid #e5e7eb" }}>
                  <td style={thTd}>{log.attendance_date ? String(log.attendance_date).slice(0, 10) : "-"}</td>
                  <td style={thTd}><strong>{log.time_in}</strong></td>
                  <td style={thTd}>{log.full_name}</td>
                  <td style={thTd}><code>{log.qr_code}</code></td>
                  <td style={thTd}>
                    <span style={{ padding: "4px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: "600", background: "#dcfce7", color: "#166534" }}>
                      Checked In
                    </span>
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ ...thTd, textAlign: "center", color: "#6b7280" }}>
                    No attendance records found for this date.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


const cardStyle = { background: "#fff", padding: "20px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" };
const inputStyle = { padding: "10px", border: "1px solid #d1d5db", borderRadius: "8px", fontSize: "14px" };
const btnPrimary = { padding: "10px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnGreen = { padding: "8px 14px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnRed = { padding: "8px 14px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px" };