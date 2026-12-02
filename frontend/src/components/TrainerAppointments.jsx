import { useState } from "react";

const TrainerAppointments = ({
  appointments,
  isExpanded = false,
  onRefresh,
}) => {
  const [selectedApp, setSelectedApp] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const openReviewModal = (app) => {
    setSelectedApp(app);
    setRejectionReason(app.rejection_reason || "");
  };

  const closeReviewModal = () => {
    setSelectedApp(null);
    setRejectionReason("");
  };

  const handleAppointmentAction = async (id, newStatus) => {
    const reasonToSave =
      newStatus === "Rejected" ? rejectionReason.trim() : null;

    if (newStatus === "Rejected" && !reasonToSave) {
      alert("Please type the reason for rejecting this appointment.");
      return;
    }

    const res = await fetch(`http://localhost:3000/trainer/appointments/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: newStatus,
        rejection_reason: reasonToSave,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Failed to update appointment.");
      return;
    }

    if (onRefresh) onRefresh();
    closeReviewModal();
  };

  return (
    <>
      <div className={`table-scroll ${isExpanded ? "table-scroll-expanded" : ""}`}>
        <table className="simple-table">
          <thead>
            <tr>
              <th>Client Name</th>
              <th>Date</th>
              <th>Membership Type</th>
              <th>Membership Period</th>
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
              appointments.map((app) => {
                const startDate = app.membership_start
                  ? app.membership_start.split("T")[0]
                  : null;
                const endDate = app.membership_end
                  ? app.membership_end.split("T")[0]
                  : null;
                const isCancelled = app.appointment_status === "Cancelled";
                const statusClass = isCancelled
                  ? "status-rejected"
                  : `status-${app.appointment_status.toLowerCase()}`;

                return (
                  <tr key={app.appointment_id}>
                    <td>{app.full_name}</td>
                    <td>{app.appointment_date ? app.appointment_date.split("T")[0] : ""}</td>
                    <td>
                      <strong>{app.membership_type || "No Membership"}</strong>
                    </td>
                    <td>
                      {startDate && endDate ? `${startDate} to ${endDate}` : "N/A"}
                    </td>
                    <td>
                      <strong className={statusClass}>
                        {app.appointment_status}
                      </strong>
                      {app.rejection_reason && (
                        <p className="rejection-text">
                          Reason: {app.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td>
                      {!isCancelled ? (
                        <button
                          className="btn-review"
                          onClick={() => openReviewModal(app)}
                        >
                          Review
                        </button>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Appointment Review & Rejection Modal */}
      {selectedApp && (
        <div className="modal-overlay" onClick={closeReviewModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>Appointment Request Details</h3>
            <p>
              <strong>Client Name:</strong> {selectedApp.full_name}
            </p>
            <p>
              <strong>Email:</strong> {selectedApp.email}
            </p>
            <p>
              <strong>Contact:</strong> {selectedApp.contact_number}
            </p>
            <p>
              <strong>Appointment Date:</strong>{" "}
              {selectedApp.appointment_date ? selectedApp.appointment_date.split("T")[0] : ""}
            </p>
            <p>
              <strong>Membership Type:</strong>{" "}
              {selectedApp.membership_type || "No Membership"}
            </p>
            <p>
              <strong>Membership Period:</strong>{" "}
              {selectedApp.membership_start && selectedApp.membership_end
                ? `${selectedApp.membership_start.split("T")[0]} to ${selectedApp.membership_end.split("T")[0]}`
                : "N/A"}
            </p>
            <p>
              <strong>Current Status:</strong> {selectedApp.appointment_status}
            </p>

            <label>Rejection Reason (Required if rejecting):</label>
            <textarea
              rows="3"
              placeholder="Enter reason for rejection..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />

            <div className="modal-actions">
              <button
                className="btn-accept"
                onClick={() =>
                  handleAppointmentAction(selectedApp.appointment_id, "Accepted")
                }
              >
                Accept
              </button>
              <button
                className="btn-reject"
                onClick={() =>
                  handleAppointmentAction(selectedApp.appointment_id, "Rejected")
                }
              >
                Reject
              </button>
              <button className="btn-close" onClick={closeReviewModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default TrainerAppointments;