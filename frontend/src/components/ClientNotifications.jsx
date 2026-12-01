// Objective 2.5.1: Implement client notifications
import { useState } from "react";

const ClientNotifications = ({ notifications, onMarkRead }) => {
  const [open, setOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const formatDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const handleItemClick = async (notif) => {
    if (notif.is_read) return;
    try {
      const res = await fetch(
        `[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/client/notifications/read/${notif.notification_id}`,
        { method: "PUT" }
      );
      if (res.ok && onMarkRead) {
        onMarkRead(notif.notification_id);
      }
    } catch (err) {
      console.error("Error marking notification as read:", err);
    }
  };

  return (
    <div className="notif-box">
      <button
        type="button"
        className="client-notif-btn"
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
      >
        Notifications
        {unreadCount > 0 && <span className="sidebar-badge">{unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-menu">
          <div className="client-notif-header">
            <strong>Notifications ({unreadCount} unread)</strong>
          </div>

          {notifications.length === 0 ? (
            <p className="table-empty">No notifications available.</p>
          ) : (
            <div className="client-notif-list">
              {notifications.map((n) => (
                <div
                  key={n.notification_id}
                  className={`client-notif-item ${
                    n.is_read ? "notif-read" : "notif-unread"
                  }`}
                  onClick={() => handleItemClick(n)}
                >
                  <div className="client-notif-top">
                    <span>{n.title}</span>
                    <small>{formatDate(n.created_at)}</small>
                  </div>
                  <p>{n.message}</p>
                </div>
              ))}
            </div>
          )}

          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      )}
    </div>
  );
};

export default ClientNotifications;