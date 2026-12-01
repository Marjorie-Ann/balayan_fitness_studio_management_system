import React, { useState } from "react";
import AdminDashboard from "../pages/AdminDashboard";
import AdminAccounts from "../pages/AdminAccounts";
import AdminMemberships from "../pages/AdminMemberships";
import AdminPayments from "../pages/AdminPayments";
import AdminAttendance from "../pages/AdminAttendance";

export default function AdminLayout({ admin, onLogout }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [hoveredTab, setHoveredTab] = useState(null);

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
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "Arial, sans-serif", color: "#22252a" }}>
      {/* Sidebar */}
      <aside
        style={{
          width: "245px",
          background: "#1f2226",
          color: "#f3f4f6",
          padding: "22px 18px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          borderRight: "2px solid #c59b27",
        }}
      >
        <div>
          <div style={{ paddingBottom: "16px", marginBottom: "20px", borderBottom: "1px solid #343840" }}>
            <h2 style={{ fontSize: "19px", fontWeight: "800", color: "#e5c158", margin: "0 0 4px 0" }}>
              Balayan Fitness
            </h2>
            <p style={{ fontSize: "12px", color: "#9ca3af", margin: 0 }}>
              Welcome, {admin?.username || "Admin"}
            </p>
          </div>

          <nav style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const isHovered = hoveredTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  onMouseEnter={() => setHoveredTab(item.id)}
                  onMouseLeave={() => setHoveredTab(null)}
                  style={{
                    padding: "11px 14px",
                    borderRadius: "8px",
                    border: "none",
                    textAlign: "left",
                    cursor: "pointer",
                    fontSize: "14px",
                    transition: "all 0.15s ease",
                    background: isActive
                      ? "#c59b27"
                      : isHovered
                      ? "#2c3036"
                      : "transparent",
                    color: isActive
                      ? "#181a1d"
                      : isHovered
                      ? "#e5c158"
                      : "#d1d5db",
                    fontWeight: isActive ? "700" : "600",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ paddingTop: "16px", borderTop: "1px solid #343840" }}>
          <button
            type="button"
            onClick={onLogout}
            style={{
              width: "100%",
              padding: "11px",
              background: "#dc2626",
              color: "#ffffff",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: "700",
            }}
          >
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, background: "#f8f7f4", padding: "28px" }}>
        {renderPage()}
      </main>
    </div>
  );
}