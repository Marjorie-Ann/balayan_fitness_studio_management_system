import React, { useState } from "react";
import AdminDashboard from "../pages/AdminDashboard";
import AdminAccounts from "../pages/AdminAccounts";
import AdminMemberships from "../pages/AdminMemberships";
import AdminPayments from "../pages/AdminPayments";
import AdminAttendance from "../pages/AdminAttendance";

export default function AdminLayout({ admin, onLogout }) {
  const [activeTab, setActiveTab] = useState("dashboard");

  const navItems = [
    { id: "dashboard", label: "Dashboard Overview" },
    { id: "accounts", label: "Accounts & QR Codes" },
    { id: "memberships", label: "Memberships" },
    { id: "payments", label: "Cash Payments" },
    { id: "attendance", label: "QR Attendance" },
  ];

  const renderPage = () => {
    switch (activeTab) {
      case "dashboard":
        return <AdminDashboard onNavigate={setActiveTab} />;
      case "accounts":
        return <AdminAccounts />;
      case "memberships":
        return <AdminMemberships />;
      case "payments":
        return <AdminPayments />;
      case "attendance":
        return <AdminAttendance />;
      default:
        return <AdminDashboard onNavigate={setActiveTab} />;
    }
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "sans-serif" }}>
      {/* Sidebar */}
      <aside style={{ width: "240px", background: "#111827", color: "#fff", padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div>
          <h2 style={{ fontSize: "18px", marginBottom: "4px" }}>Balayan Fitness</h2>
          <p style={{ fontSize: "12px", color: "#9ca3af", marginBottom: "24px" }}>
            Welcome, {admin?.username || "Admin"}
          </p>
          <nav style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                style={{
                  padding: "10px 14px",
                  borderRadius: "8px",
                  border: "none",
                  textAlign: "left",
                  cursor: "pointer",
                  color: "#fff",
                  background: activeTab === item.id ? "#2563eb" : "transparent",
                  fontWeight: activeTab === item.id ? "600" : "400",
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={onLogout}
          style={{ padding: "10px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" }}
        >
          Log Out
        </button>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, background: "#f3f4f6", padding: "28px" }}>
        {renderPage()}
      </main>
    </div>
  );
}