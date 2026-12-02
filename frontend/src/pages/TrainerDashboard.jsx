import { useState, useEffect, useCallback } from "react";
import TrainerAppointments from "../components/TrainerAppointments";
import TrainerAvailability from "../components/TrainerAvailability";
import TrainerFitnessProgress from "../components/TrainerFitnessProgress";

const DashboardPage = ({ trainer, onLogout, onGoToChangePassword }) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [showNotif, setShowNotif] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [trainersList, setTrainersList] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [myClients, setMyClients] = useState([]);
  const [progressRecords, setProgressRecords] = useState([]);

  // Hugutin ang actual trainer object kahit naka-wrap sa .trainer, .user, o .data
  const resolvedTrainer = trainer?.trainer || trainer?.user || trainer?.data || trainer;
  const trainerName = resolvedTrainer?.full_name || resolvedTrainer?.username || "Trainer";
  const userId = resolvedTrainer?.user_id || resolvedTrainer?.id;

  const refreshTrainerDashboardData = useCallback(() => {
    if (!userId) return;

    fetch(`http://localhost:3000/trainer/notifications/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setNotifications(data);
      });

    fetch(`http://localhost:3000/trainer/appointments/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setAppointments(data);
      });

    fetch(`http://localhost:3000/trainer/availability/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setAvailability(data);
      });

    fetch("http://localhost:3000/trainer/all-trainers")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setTrainersList(data);
        }
      });

    fetch(`http://localhost:3000/trainer/my-clients/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setMyClients(data);
      });

    fetch(`http://localhost:3000/trainer/fitness-progress/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProgressRecords(data);
      });
  }, [userId]);

  useEffect(() => {
    refreshTrainerDashboardData();
  }, [refreshTrainerDashboardData]);

  const acceptedAppointments = appointments.filter(
    (app) => app.appointment_status === "Accepted"
  );

  // Lahat ng unique clients na may 'Accepted' appointment
  const dropdownClients = (() => {
    const map = new Map();
    myClients.forEach((c) => {
      if (c.client_id) map.set(Number(c.client_id), c.full_name);
    });
    appointments.forEach((app) => {
      if (app.appointment_status === "Accepted" && app.client_id) {
        map.set(Number(app.client_id), app.full_name);
      }
    });
    return Array.from(map.entries()).map(([client_id, full_name]) => ({
      client_id,
      full_name,
    }));
  })();

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Summary Counts
  const pendingCount = appointments.filter(
    (app) => app.appointment_status === "Pending"
  ).length;
  const acceptedCount = acceptedAppointments.length;
  const availableSlotsCount = availability.filter(
    (slot) => slot.slot_status === "Available"
  ).length;
  const activeClientsCount = dropdownClients.length;
  const totalProgressCount = progressRecords.length;

  // Unique client counts per Membership Type (Weekly, Monthly, Yearly)
  const uniqueClientMemberships = new Map();
  appointments.forEach((app) => {
    if (app.client_id && app.membership_type && !uniqueClientMemberships.has(app.client_id)) {
      uniqueClientMemberships.set(
        app.client_id,
        String(app.membership_type).trim().toLowerCase()
      );
    }
  });

  const weeklyCount = Array.from(uniqueClientMemberships.values()).filter(
    (type) => type.includes("week")
  ).length;
  const monthlyCount = Array.from(uniqueClientMemberships.values()).filter(
    (type) => type.includes("month")
  ).length;
  const yearlyCount = Array.from(uniqueClientMemberships.values()).filter(
    (type) => type.includes("year") || type.includes("annual")
  ).length;

  const filteredNotifications = notifications.filter((n) => {
    const keyword = searchQuery.toLowerCase();
    return (
      (n.text || "").toLowerCase().includes(keyword) ||
      (n.type || "").toLowerCase().includes(keyword)
    );
  });

  const filteredAppointments = appointments.filter((app) => {
    const keyword = searchQuery.toLowerCase();
    return (
      app.full_name.toLowerCase().includes(keyword) ||
      (app.appointment_date || "").toLowerCase().includes(keyword) ||
      app.appointment_status.toLowerCase().includes(keyword) ||
      (app.membership_type || "").toLowerCase().includes(keyword)
    );
  });

  const filteredAvailability = availability.filter((slot) => {
    const keyword = searchQuery.toLowerCase();
    return (
      (slot.full_name || "").toLowerCase().includes(keyword) ||
      slot.available_date.toLowerCase().includes(keyword) ||
      slot.slot_status.toLowerCase().includes(keyword)
    );
  });

  const filteredProgress = progressRecords.filter((rec) => {
    const keyword = searchQuery.toLowerCase();
    return (
      (rec.client_name || "").toLowerCase().includes(keyword) ||
      (rec.recorded_date || "").toLowerCase().includes(keyword) ||
      (rec.remarks || "").toLowerCase().includes(keyword)
    );
  });

  const handleSelectTab = (tab) => {
    setActiveTab(tab);
    setIsSidebarOpen(false);
  };

  // Mark ONLY the clicked notification as read
  const handleMarkAsRead = async (notif) => {
    if (!notif || notif.read) return;

    setNotifications((prev) =>
      prev.map((item) =>
        item.id === notif.id ? { ...item, read: 1 } : item
      )
    );

    try {
      await fetch(`http://localhost:3000/trainer/notifications/read/${notif.id}`, {
        method: "PUT",
      });
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const handleToggleNotif = () => {
    setShowNotif((prev) => !prev);
  };

  return (
    <div className="dash-layout">
      {isSidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* COLLAPSIBLE RIGHT SIDEBAR */}
      <aside className={`dash-sidebar ${isSidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand-row">
          <div className="sidebar-brand">
            <h3>Balayan Fitness</h3>
            <span>Trainer Portal</span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              style={{ width: "16px", height: "16px", display: "block" }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`sidebar-link ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => handleSelectTab("overview")}
          >
            Dashboard Overview
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === "appointments" ? "active" : ""}`}
            onClick={() => handleSelectTab("appointments")}
          >
            <span>Appointment Requests</span>
            {pendingCount > 0 && (
              <span className="sidebar-badge">{pendingCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === "availability" ? "active" : ""}`}
            onClick={() => handleSelectTab("availability")}
          >
            Trainer Availability
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === "progress" ? "active" : ""}`}
            onClick={() => handleSelectTab("progress")}
          >
            Fitness Progress
          </button>
        </nav>

        <div className="sidebar-footer client-sidebar-footer">
          <button
            type="button"
            className="btn-gold client-sidebar-pass-btn"
            onClick={() => {
              setIsSidebarOpen(false);
              if (onGoToChangePassword) onGoToChangePassword();
            }}
          >
            Change Password
          </button>
          <button type="button" className="sidebar-logout" onClick={onLogout}>
            Log Out
          </button>
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="dash-main-area">
        <header className="dash-header">
          <div className="dash-header-left">
            <h2>BALAYAN FITNESS STUDIO</h2>
          </div>

          <input
            type="text"
            className="dash-search"
            placeholder="Search notifications, clients, membership, schedules..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          <div className="dash-actions">
            <div className="notif-box">
              <button
                type="button"
                className="client-notif-btn"
                onClick={handleToggleNotif}
              >
                Notifications
                {unreadCount > 0 && (
                  <span className="sidebar-badge">{unreadCount}</span>
                )}
              </button>

              {showNotif && (
                <div className="notif-menu">
                  <div className="client-notif-header">
                    <strong>Notifications ({unreadCount} unread)</strong>
                  </div>

                  <div className="client-notif-list">
                    {filteredNotifications.length === 0 ? (
                      <p className="table-empty">No notifications found</p>
                    ) : (
                      filteredNotifications.map((n) => (
                        <div
                          key={n.id}
                          className={`client-notif-item ${
                            n.read ? "notif-read" : "notif-unread"
                          }`}
                          onClick={() => handleMarkAsRead(n)}
                          style={{ cursor: "pointer" }}
                        >
                          <div className="client-notif-top">
                            <strong>{n.type}</strong>
                            <small>
                              {n.date
                                ? new Date(n.date).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : ""}
                            </small>
                          </div>
                          <p
                            style={{
                              fontWeight: n.read ? "400" : "700",
                            }}
                          >
                            {n.text}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <button type="button" onClick={() => setShowNotif(false)}>
                    Close
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                style={{ width: "22px", height: "22px", display: "block" }}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
          </div>
        </header>

        <main className="dash-content">

          {/* TAB 1: COMPLETE DASHBOARD OVERVIEW */}
          {activeTab === "overview" && (
            <>
              <div className="dash-page-header">
                <h2>Welcome, {trainerName}</h2>
                <p>Overview of your clients, appointments, schedules, and memberships</p>
              </div>

              <div className="summary-grid">
                <div className="summary-card">
                  <span className="summary-label">Active Clients</span>
                  <strong className="summary-value">{activeClientsCount} / 35</strong>
                </div>

                <div className="summary-card">
                  <span className="summary-label">Pending Requests</span>
                  <strong className="summary-value">{pendingCount}</strong>
                </div>

                <div className="summary-card">
                  <span className="summary-label">Accepted Sessions</span>
                  <strong className="summary-value">{acceptedCount}</strong>
                </div>

                <div className="summary-card">
                  <span className="summary-label">Available Slots</span>
                  <strong className="summary-value">{availableSlotsCount}</strong>
                </div>

                <div className="summary-card">
                  <span className="summary-label">Fitness Progress Records</span>
                  <strong className="summary-value">{totalProgressCount}</strong>
                </div>

                <div className="summary-card">
                  <span className="summary-label">Weekly Members</span>
                  <strong className="summary-value">{weeklyCount}</strong>
                </div>

                <div className="summary-card">
                  <span className="summary-label">Monthly Members</span>
                  <strong className="summary-value">{monthlyCount}</strong>
                </div>

                <div className="summary-card">
                  <span className="summary-label">Yearly Members</span>
                  <strong className="summary-value">{yearlyCount}</strong>
                </div>
              </div>

              {/* 1. Appointment Requests Overview */}
              <div className="dash-box">
                <div className="dash-box-header-row">
                  <h3>Appointment Requests</h3>
                  <button
                    type="button"
                    className="btn-view-all"
                    onClick={() => handleSelectTab("appointments")}
                  >
                    View All ({filteredAppointments.length})
                  </button>
                </div>

                <TrainerAppointments
                  appointments={filteredAppointments}
                  isExpanded={false}
                  onRefresh={refreshTrainerDashboardData}
                />
              </div>

              {/* 2. Trainer Availability Overview */}
              <div className="dash-box dash-box-spaced">
                <div className="dash-box-header-row">
                  <h3>Trainer Availability</h3>
                  <button
                    type="button"
                    className="btn-view-all"
                    onClick={() => handleSelectTab("availability")}
                  >
                    View All ({filteredAvailability.length})
                  </button>
                </div>

                <TrainerAvailability
                  userId={userId}
                  availability={filteredAvailability}
                  setAvailability={setAvailability}
                  trainersList={trainersList}
                  acceptedAppointments={acceptedAppointments}
                  isExpanded={false}
                  onRefresh={refreshTrainerDashboardData}
                />
              </div>

              {/* 3. Client Fitness Progress Overview */}
              <div className="dash-box dash-box-spaced">
                <div className="dash-box-header-row">
                  <h3>Client Fitness Progress</h3>
                  <button
                    type="button"
                    className="btn-view-all"
                    onClick={() => handleSelectTab("progress")}
                  >
                    View All ({filteredProgress.length})
                  </button>
                </div>

                <TrainerFitnessProgress
                  userId={userId}
                  dropdownClients={dropdownClients}
                  progressRecords={filteredProgress}
                  setProgressRecords={setProgressRecords}
                  isExpanded={false}
                />
              </div>
            </>
          )}

          {/* TAB 2: FULL APPOINTMENT REQUESTS VIEW */}
          {activeTab === "appointments" && (
            <>
              <div className="dash-page-header">
                <h2>Appointment Requests</h2>
                <p>Review, accept, or reject client training session requests</p>
              </div>

              <div className="dash-box dash-box-expanded">
                <TrainerAppointments
                  appointments={filteredAppointments}
                  isExpanded={true}
                  onRefresh={refreshTrainerDashboardData}
                />
              </div>
            </>
          )}

          {/* TAB 3: FULL TRAINER AVAILABILITY VIEW */}
          {activeTab === "availability" && (
            <>
              <div className="dash-page-header">
                <h2>Trainer Availability</h2>
                <p>Add or manage available training schedules (6:00 AM - 10:00 PM)</p>
              </div>

              <div className="dash-box dash-box-expanded">
                <TrainerAvailability
                  userId={userId}
                  availability={filteredAvailability}
                  setAvailability={setAvailability}
                  trainersList={trainersList}
                  acceptedAppointments={acceptedAppointments}
                  isExpanded={true}
                  onRefresh={refreshTrainerDashboardData}
                />
              </div>
            </>
          )}

          {/* TAB 4: FULL CLIENT FITNESS PROGRESS VIEW */}
          {activeTab === "progress" && (
            <>
              <div className="dash-page-header">
                <h2>Client Fitness Progress</h2>
                <p>Record client height, weight, and automatically calculated BMI</p>
              </div>

              <div className="dash-box dash-box-expanded">
                <TrainerFitnessProgress
                  userId={userId}
                  dropdownClients={dropdownClients}
                  progressRecords={filteredProgress}
                  setProgressRecords={setProgressRecords}
                  isExpanded={true}
                />
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default DashboardPage;