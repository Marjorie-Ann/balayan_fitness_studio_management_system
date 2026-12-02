import { useState } from "react";

const formatTime12Hour = (timeStr) => {
  if (!timeStr) return "";
  const [hoursStr, minutesStr] = String(timeStr).split(":");
  let hours = parseInt(hoursStr, 10);
  const minutes = minutesStr || "00";
  const period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${period}`;
};

const formatLocalDate = (dateVal) => {
  if (!dateVal) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateVal).trim())) {
    return String(dateVal).trim();
  }
  const d = new Date(dateVal);
  if (isNaN(d)) return String(dateVal).split("T")[0];
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const TrainerAppointments = ({
  appointments = [],
  setAppointments,
  isExpanded = false,
  onRefresh,
}) => {
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openReviewModal = (appt) => {
    setSelectedAppt(appt);
    setRejectionReason(appt.rejection_reason || "");
  };

  const closeModal = () => {
    setSelectedAppt(null);
    setRejectionReason("");
  };

  const handleStatusUpdate = async (newStatus) => {
    if (!selectedAppt) return;

    if (newStatus === "Rejected" && !rejectionReason.trim()) {
      alert("Please enter a rejection reason before rejecting.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(
        `http://localhost:3000/trainer/appointments/${selectedAppt.appointment_id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: newStatus,
            rejection_reason:
              newStatus === "Rejected" ? rejectionReason.trim() : null,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to update appointment status.");
        return;
      }

      if (setAppointments) {
        setAppointments((prev) =>
          prev.map((item) =>
            item.appointment_id === selectedAppt.appointment_id
              ? {
                  ...item,
                  appointment_status: newStatus,
                  rejection_reason:
                    newStatus === "Rejected" ? rejectionReason.trim() : null,
                }
              : item
          )
        );
      }

      closeModal();
      if (onRefresh) onRefresh();
    } catch (err) {
      alert("Network error while updating appointment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <div
        className={`table-scroll ${isExpanded ? "table-scroll-expanded" : ""}`}
      >
        <table className="simple-table appointments-table">
          <thead>
            <tr>
              <th>Client Name</th>
              <th>Date</th>
              <th>Time</th>
              <th>Membership Type</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {appointments.length === 0 ? (
              <tr>
                <td colSpan="6" className="table-empty">
                  No appointment requests found.
                </td>
              </tr>
            ) : (
              appointments.map((appt) => {
                const status = appt.appointment_status;
                const isClosed =
                  status === "Rejected" || status === "Cancelled";
                const statusClass =
                  status === "Accepted"
                    ? "status-accepted"
                    : status === "Rejected" || status === "Cancelled"
                    ? "status-rejected"
                    : "status-pending";

                return (
                  <tr key={appt.appointment_id}>
                    <td>
                      <div>{appt.full_name}</div>
                      {status === "Rejected" && appt.rejection_reason && (
                        <p className="rejection-text">
                          Reason: {appt.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td>{formatLocalDate(appt.appointment_date)}</td>
                    <td>
                      {formatTime12Hour(appt.start_time)} -{" "}
                      {formatTime12Hour(appt.end_time)}
                    </td>
                    <td>{appt.membership_type || "N/A"}</td>
                    <td>
                      <strong className={statusClass}>{status}</strong>
                    </td>
                    <td>
                      {isClosed ? (
                        <span>—</span>
                      ) : (
                        <button
                          type="button"
                          className="btn-review"
                          onClick={() => openReviewModal(appt)}
                        >
                          Review
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Review Modal */}
      {selectedAppt && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>Appointment Request Details</h3>
            <div className="review-details">
              <p>
                <strong>Client Name:</strong> {selectedAppt.full_name}
              </p>
              <p>
                <strong>Email:</strong> {selectedAppt.email || "N/A"}
              </p>
              <p>
                <strong>Contact:</strong> {selectedAppt.contact_number || "N/A"}
              </p>
              <p>
                <strong>Appointment Date:</strong>{" "}
                {formatLocalDate(selectedAppt.appointment_date)}
              </p>
              <p>
                <strong>Time Slot:</strong>{" "}
                {formatTime12Hour(selectedAppt.start_time)} -{" "}
                {formatTime12Hour(selectedAppt.end_time)}
              </p>
              <p>
                <strong>Membership Type:</strong>{" "}
                {selectedAppt.membership_type || "N/A"}
              </p>
              <p>
                <strong>Membership Period:</strong>{" "}
                {selectedAppt.membership_start && selectedAppt.membership_end
                  ? `${formatLocalDate(selectedAppt.membership_start)} to ${formatLocalDate(selectedAppt.membership_end)}`
                  : "N/A"}
              </p>
              <p>
                <strong>Current Status:</strong>{" "}
                {selectedAppt.appointment_status}
              </p>
            </div>

            <div className="reject-section">
              <label>Rejection Reason:</label>
              <textarea
                rows="3"
                placeholder="Enter reason for rejection..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
              />
            </div>

            <div className="modal-buttons">
              <button
                type="button"
                className="btn-accept"
                disabled={isSubmitting}
                onClick={() => handleStatusUpdate("Accepted")}
              >
                Accept
              </button>
              <button
                type="button"
                className="btn-reject"
                disabled={isSubmitting}
                onClick={() => handleStatusUpdate("Rejected")}
              >
                Reject
              </button>
              <button
                type="button"
                className="btn-close"
                disabled={isSubmitting}
                onClick={closeModal}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrainerAppointments;