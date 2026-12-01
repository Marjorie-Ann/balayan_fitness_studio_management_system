import React, { useEffect, useState } from "react";

export default function AdminDashboard({ onNavigate }) {
  const [summary, setSummary] = useState({
    totalRegisteredMembers: 0,
    activeMemberships: 0,
    expiredMemberships: 0,
    todayAttendance: 0,
  });
  const [selectedCard, setSelectedCard] = useState(null); // "members" | "active" | "expired" | "attendance"
  const [detailList, setDetailList] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSummary = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/dashboard-summary");
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load dashboard summary.");
      setSummary(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const handleCardClick = async (cardKey) => {
    // Kapag pinindot ulit ang parehong box, isasara ang preview panel
    if (selectedCard === cardKey) {
      setSelectedCard(null);
      setDetailList([]);
      return;
    }

    setSelectedCard(cardKey);
    setDetailLoading(true);
    setDetailList([]);

    try {
      if (cardKey === "members") {
        const res = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/clients");
        const data = await res.json();
        if (res.ok) setDetailList(data.data || []);
      } else if (cardKey === "active") {
        const res = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/memberships");
        const data = await res.json();
        if (res.ok) {
          setDetailList((data.data || []).filter((m) => m.status === "Active"));
        }
      } else if (cardKey === "expired") {
        const res = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/memberships");
        const data = await res.json();
        if (res.ok) {
          setDetailList((data.data || []).filter((m) => m.status === "Expired"));
        }
      } else if (cardKey === "attendance") {
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const res = await fetch(`[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/attendance?date=${today}`);
        const data = await res.json();
        if (res.ok) setDetailList(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDetailLoading(false);
    }
  };

  const cards = [
    {
      key: "members",
      label: "Total Registered Members",
      value: summary.totalRegisteredMembers,
      color: "#2563eb",
      hint: "Click to view all registered members",
    },
    {
      key: "active",
      label: "Active Memberships",
      value: summary.activeMemberships,
      color: "#16a34a",
      hint: "Click to view active plans",
    },
    {
      key: "expired",
      label: "Expired Memberships",
      value: summary.expiredMemberships,
      color: "#dc2626",
      hint: "Click to view expired plans",
    },
    {
      key: "attendance",
      label: "Today's Attendance",
      value: summary.todayAttendance,
      color: "#9333ea",
      hint: "Click to view today's check-ins",
    },
  ];

  const cardTitles = {
    members: "Registered Members List",
    active: "Active Memberships List",
    expired: "Expired Memberships List",
    attendance: "Today's Attendance Logs",
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "24px" }}>Dashboard Overview</h1>
          <p style={{ margin: "4px 0 0", color: "#6b7280" }}>Balayan Fitness Studio Management Summary</p>
        </div>
        <button
          onClick={() => {
            fetchSummary();
            if (selectedCard) handleCardClick(selectedCard);
          }}
          style={btnSecondary}
        >
          Refresh
        </button>
      </div>

      {error && <div style={alertError}>{error}</div>}

      {loading ? (
        <p>Loading dashboard data...</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px", marginBottom: "24px" }}>
          {cards.map((card) => {
            const isSelected = selectedCard === card.key;
            return (
              <div
                key={card.key}
                onClick={() => handleCardClick(card.key)}
                style={{
                  background: isSelected ? "#eff6ff" : "#fff",
                  padding: "20px",
                  borderRadius: "12px",
                  borderLeft: `6px solid ${card.color}`,
                  borderTop: isSelected ? `2px solid ${card.color}` : "2px solid transparent",
                  borderRight: isSelected ? `2px solid ${card.color}` : "2px solid transparent",
                  borderBottom: isSelected ? `2px solid ${card.color}` : "2px solid transparent",
                  boxShadow: isSelected ? "0 6px 16px rgba(37, 99, 235, 0.15)" : "0 1px 3px rgba(0,0,0,0.08)",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <p style={{ margin: 0, fontSize: "13px", color: "#6b7280", fontWeight: "600" }}>{card.label}</p>
                <h2 style={{ margin: "10px 0 6px", fontSize: "32px", color: "#111827" }}>{card.value}</h2>
                <span style={{ fontSize: "12px", color: card.color, fontWeight: "600" }}>
                  {isSelected ? "▲ Hide details" : `▼ ${card.hint}`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Details Panel kapag may pinindot na Box */}
      {selectedCard && (
        <div style={{ background: "#fff", padding: "20px", borderRadius: "12px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", marginBottom: "24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <h3 style={{ margin: 0, fontSize: "18px" }}>{cardTitles[selectedCard]}</h3>
            <div style={{ display: "flex", gap: "8px" }}>
              {selectedCard === "members" && (
                <button onClick={() => onNavigate("accounts")} style={btnSmallBlue}>Manage Accounts →</button>
              )}
              {(selectedCard === "active" || selectedCard === "expired") && (
                <button onClick={() => onNavigate("memberships")} style={btnSmallBlue}>Manage Memberships →</button>
              )}
              {selectedCard === "attendance" && (
                <button onClick={() => onNavigate("attendance")} style={btnSmallBlue}>Open QR Scanner →</button>
              )}
              <button onClick={() => setSelectedCard(null)} style={btnSmallGray}>Close</button>
            </div>
          </div>

          {detailLoading ? (
            <p style={{ color: "#6b7280" }}>Loading records...</p>
          ) : detailList.length === 0 ? (
            <p style={{ color: "#6b7280", margin: 0 }}>No records found in this category.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              {selectedCard === "members" && (
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                      <th style={thTd}>Full Name</th>
                      <th style={thTd}>Username</th>
                      <th style={thTd}>Email</th>
                      <th style={thTd}>Contact</th>
                      <th style={thTd}>QR Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailList.map((m) => (
                      <tr key={m.client_id} style={{ borderTop: "1px solid #e5e7eb" }}>
                        <td style={thTd}><strong>{m.full_name}</strong></td>
                        <td style={thTd}>{m.username}</td>
                        <td style={thTd}>{m.email || "-"}</td>
                        <td style={thTd}>{m.contact_number || "-"}</td>
                        <td style={thTd}><code>{m.qr_code}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {(selectedCard === "active" || selectedCard === "expired") && (
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                      <th style={thTd}>Client Name</th>
                      <th style={thTd}>Plan Type</th>
                      <th style={thTd}>Start Date</th>
                      <th style={thTd}>Expiration Date</th>
                      <th style={thTd}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailList.map((item) => (
                      <tr key={item.membership_id} style={{ borderTop: "1px solid #e5e7eb" }}>
                        <td style={thTd}><strong>{item.full_name}</strong></td>
                        <td style={thTd}>{item.membership_type}</td>
                        <td style={thTd}>{String(item.start_date).slice(0, 10)}</td>
                        <td style={thTd}>{String(item.expiration_date).slice(0, 10)}</td>
                        <td style={thTd}>
                          <span style={{
                            padding: "3px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: "600",
                            background: item.status === "Active" ? "#dcfce7" : "#fee2e2",
                            color: item.status === "Active" ? "#166534" : "#991b1b"
                          }}>
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {selectedCard === "attendance" && (
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                      <th style={thTd}>Time In</th>
                      <th style={thTd}>Client Name</th>
                      <th style={thTd}>QR Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailList.map((log) => (
                      <tr key={log.attendance_id} style={{ borderTop: "1px solid #e5e7eb" }}>
                        <td style={thTd}><strong>{log.time_in}</strong></td>
                        <td style={thTd}>{log.full_name}</td>
                        <td style={thTd}><code>{log.qr_code}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}

      {/* Quick Actions */}
      <div style={{ background: "#fff", padding: "20px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <h3 style={{ marginTop: 0 }}>Quick Actions</h3>
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
          <button onClick={() => onNavigate("accounts")} style={btnPrimary}>+ Create Client / Trainer Account</button>
          <button onClick={() => onNavigate("memberships")} style={btnPrimary}>+ Assign Membership</button>
          <button onClick={() => onNavigate("payments")} style={btnPrimary}>+ Record Cash Payment</button>
          <button onClick={() => onNavigate("attendance")} style={{ ...btnPrimary, background: "#16a34a" }}>Scan QR Attendance</button>
        </div>
      </div>
    </div>
  );
}

const btnPrimary = { padding: "10px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnSecondary = { padding: "8px 14px", background: "#fff", border: "1px solid #d1d5db", borderRadius: "8px", cursor: "pointer" };
const btnSmallBlue = { padding: "6px 12px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnSmallGray = { padding: "6px 12px", background: "#e5e7eb", color: "#111827", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" };
const alertError = { background: "#fee2e2", color: "#991b1b", padding: "12px", borderRadius: "8px", marginBottom: "16px" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px" };