import { useState, useEffect, useCallback } from "react";
import ClientMembership from "../components/ClientMembership";
import ClientQrCode from "../components/ClientQrCode";
import TrainerAppointmentRequest from "../components/TrainerAppointmentRequest";
import ClientAppointments from "../components/ClientAppointments";
import ClientFitnessProgress from "../components/ClientFitnessProgress";
import ClientNotifications from "../components/ClientNotifications";

const ClientDashboard = ({ client, onLogout, onGoToChangePassword }) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [memberships, setMemberships] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [progress, setProgress] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const fetchAllClientData = useCallback(async () => {
    if (!client?.client_id) return;

    try {
      // 2.2.1 Membership information
      const memRes = await fetch(
        `http://localhost:3000/client/membership/${client.client_id}`
      );
      if (memRes.ok) {
        const memJson = await memRes.json();
        setMemberships(memJson.message || []);
      } else {
        setMemberships([]);
      }

      // 2.2.2 Individual QR code
      const qrRes = await fetch(
        `http://localhost:3000/client/qr/${client.client_id}`
      );
      if (qrRes.ok) {
        const qrJson = await qrRes.json();
        setQrData(qrJson.message || null);
      }

      // 2.3.1 Trainer availability (excludes trainers who rejected this client)
      const availRes = await fetch(
        `http://localhost:3000/client/availability/${client.client_id}`
      );
      if (availRes.ok) {
        const availJson = await availRes.json();
        setSlots(Array.isArray(availJson) ? availJson : []);
      }

      // 2.3.3 Appointment status
      const apptRes = await fetch(
        `http://localhost:3000/client/appointments/${client.client_id}`
      );
      if (apptRes.ok) {
        const apptJson = await apptRes.json();
        setAppointments(Array.isArray(apptJson) ? apptJson : []);
      }

      // 2.4.1 Fitness progress records
      const progRes = await fetch(
        `http://localhost:3000/client/progress/${client.client_id}`
      );
      if (progRes.ok) {
        const progJson = await progRes.json();
        setProgress(Array.isArray(progJson) ? progJson : []);
      }

      // 2.5.1 Client notifications
      if (client.user_id) {
        const notifRes = await fetch(
          `http://localhost:3000/client/notifications/${client.user_id}`
        );
        if (notifRes.ok) {
          const notifJson = await notifRes.json();
          setNotifications(Array.isArray(notifJson) ? notifJson : []);
        }
      }
    } catch (error) {
      console.error("Error loading client dashboard data:", error);
    }
  }, [client]);

  useEffect(() => {
    fetchAllClientData();
  }, [fetchAllClientData]);

  // 2.1.1 Implement client logout
  const handleLogoutClick = async () => {
    try {
      await fetch("http://localhost:3000/client/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout request error:", err);
    }
    if (onLogout) onLogout();
  };

  const handleMarkNotifRead = (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.notification_id === notificationId ? { ...n, is_read: 1 } : n
      )
    );
  };

  const activeMembership = memberships[0] || null;
  const latestProgress = progress[0] || null;

  const selectTab = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  return (
    <div className="dash-layout">
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Collapsible Sidebar */}
      <aside className={`dash-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand-row">
          <div className="sidebar-brand">
            <h3>BALAYAN FITNESS</h3>
            <span>Client Portal</span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`sidebar-link ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => selectTab("overview")}
          >
            Dashboard Overview
          </button>
          <button
            type="button"
            className={`sidebar-link ${activeTab === "qr" ? "active" : ""}`}
            onClick={() => selectTab("qr")}
          >
            My QR Code
          </button>
          <button
            type="button"
            className={`sidebar-link ${activeTab === "appointments" ? "active" : ""}`}
            onClick={() => selectTab("appointments")}
          >
            Trainer Appointments
          </button>
          <button
            type="button"
            className={`sidebar-link ${activeTab === "progress" ? "active" : ""}`}
            onClick={() => selectTab("progress")}
          >
            Fitness Progress
          </button>
        </nav>

        {/* Objective 2.1.2 Change Password & Objective 2.1.1 Logout */}
        <div className="sidebar-footer client-sidebar-footer">
          <button
            type="button"
            className="btn-gold client-sidebar-pass-btn"
            onClick={() => {
              setSidebarOpen(false);
              if (onGoToChangePassword) onGoToChangePassword();
            }}
          >
            Change Password
          </button>
          <button
            type="button"
            className="sidebar-logout"
            onClick={handleLogoutClick}
          >
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="dash-main-area">
        <header className="dash-header">
          <div className="dash-header-left">
            <h2>BALAYAN FITNESS STUDIO</h2>
          </div>

          <div className="dash-actions">
            <button type="button" onClick={() => selectTab("qr")}>
              My QR Code
            </button>
            <ClientNotifications
              notifications={notifications}
              onMarkRead={handleMarkNotifRead}
            />
            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => setSidebarOpen(true)}
            >
              ☰
            </button>
          </div>
        </header>

        <main className="dash-content">
          <div className="dash-page-header">
            <h2>Welcome, {client?.full_name || "Client"}</h2>
            <p>Manage your membership, QR attendance code, appointments, and fitness progress.</p>
          </div>

          {/* Summary Cards */}
          <div className="summary-grid">
            <div className="summary-card">
              <span>Membership Status</span>
              <strong
                className={`summary-value ${
                  activeMembership?.status === "Active"
                    ? "status-accepted"
                    : "status-rejected"
                }`}
              >
                {activeMembership ? activeMembership.status : "None"}
              </strong>
            </div>

            <div className="summary-card">
              <span>Current Plan</span>
              <strong className="summary-value">
                {activeMembership ? activeMembership.membership_type : "N/A"}
              </strong>
            </div>

            <div className="summary-card">
              <span>Total Appointments</span>
              <strong className="summary-value">{appointments.length}</strong>
            </div>

            <div className="summary-card">
              <span>Latest BMI</span>
              <strong className="summary-value">
                {latestProgress ? latestProgress.bmi : "N/A"}
              </strong>
            </div>
          </div>

          {/* Overview Tab: Shows all core Objective 2 features */}
          {activeTab === "overview" && (
            <>
              <ClientMembership memberships={memberships} />

              <div className="dash-box client-qr-banner">
                <div>
                  <h3>Attendance QR Code</h3>
                  <p className="client-subtext">
                    Open your dedicated QR code view for quick front-desk scanning.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-gold"
                  onClick={() => selectTab("qr")}
                >
                  Open My QR Code
                </button>
              </div>

              <TrainerAppointmentRequest
                clientId={client?.client_id}
                slots={slots}
                appointments={appointments}
                onAppointmentBooked={fetchAllClientData}
              />

              <ClientAppointments
                appointments={appointments}
                availableSlots={slots}
                onScheduleChanged={fetchAllClientData}
              />

              <ClientFitnessProgress records={progress} />
            </>
          )}

          {/* Dedicated My QR Code View */}
          {activeTab === "qr" && (
            <ClientQrCode qrData={qrData} membership={activeMembership} />
          )}

          {/* Dedicated Trainer Appointments View */}
          {activeTab === "appointments" && (
            <>
              <TrainerAppointmentRequest
                clientId={client?.client_id}
                slots={slots}
                appointments={appointments}
                onAppointmentBooked={fetchAllClientData}
              />
              <ClientAppointments
                appointments={appointments}
                availableSlots={slots}
                onScheduleChanged={fetchAllClientData}
              />
            </>
          )}

          {/* Dedicated Fitness Progress View */}
          {activeTab === "progress" && (
            <ClientFitnessProgress records={progress} />
          )}
        </main>
      </div>
    </div>
  );
};

export default ClientDashboard;