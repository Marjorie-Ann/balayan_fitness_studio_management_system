// Objective 2.3.3: Display appointment status and schedule change request
import { useState } from "react";

const ClientAppointments = ({ appointments, availableSlots, onScheduleChanged }) => {
  const [editingApptId, setEditingApptId] = useState(null);
  const [newSlotId, setNewSlotId] = useState("");
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });

  const formatDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const formatTime = (timeStr) => {
    if (!timeStr) return "";
    const [h, m] = timeStr.split(":");
    const hour = parseInt(h, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${m} ${ampm}`;
  };

  const handleScheduleChange = async (appointmentId) => {
    setStatusMsg({ type: "", text: "" });
    if (!newSlotId) {
      setStatusMsg({ type: "error", text: "Please choose a new available time slot." });
      return;
    }

    try {
      const res = await fetch(
        `http://localhost:3000/client/appointments/change/${appointmentId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requested_new_availability_id: parseInt(newSlotId, 10),
          }),
        }
      );

      const data = await res.json();

      if (res.ok && data.success) {
        setStatusMsg({
          type: "success",
          text: "Schedule change request sent to trainer for review.",
        });
        setEditingApptId(null);
        setNewSlotId("");
        if (onScheduleChanged) onScheduleChanged();
      } else {
        setStatusMsg({
          type: "error",
          text: data.error || "Failed to request schedule change.",
        });
      }
    } catch (err) {
      setStatusMsg({ type: "error", text: "Server error while updating schedule." });
    }
  };

  return (
    <div className="dash-box">
      <h3>Display Appointment Status and Schedule Change Request</h3>

      {statusMsg.text && (
        <p className={statusMsg.type === "error" ? "form-error-msg" : "client-success-msg"}>
          {statusMsg.text}
        </p>
      )}

      {!appointments || appointments.length === 0 ? (
        <p className="table-empty">No appointments found.</p>
      ) : (
        <div className="table-scroll">
          <table className="simple-table appointments-table">
            <thead>
              <tr>
                <th>Trainer</th>
                <th>Date</th>
                <th>Time</th>
                <th>Status</th>
                <th>Schedule Change</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appt) => {
                const apptStatus = appt.status || appt.appointment_status;
                const statusClass =
                  apptStatus === "Accepted"
                    ? "status-accepted"
                    : apptStatus === "Rejected"
                    ? "status-rejected"
                    : "status-pending";

                return (
                  <tr key={appt.appointment_id}>
                    <td>
                      {appt.trainer_name}
                      {appt.referral_reason && (
                        <p className="client-change-note">
                          Referred Reason: {appt.referral_reason}
                        </p>
                      )}
                    </td>
                    <td>{formatDate(appt.appointment_date)}</td>
                    <td>
                      {formatTime(appt.start_time)} - {formatTime(appt.end_time)}
                    </td>
                    <td>
                      <strong className={statusClass}>{apptStatus}</strong>
                      {apptStatus === "Rejected" && appt.rejection_reason && (
                        <p className="rejection-text">Reason: {appt.rejection_reason}</p>
                      )}
                      {appt.change_request_status &&
                        appt.change_request_status !== "None" && (
                          <p className="client-change-note">
                            Change Request: {appt.change_request_status}
                          </p>
                        )}
                    </td>
                    <td>
                      {apptStatus !== "Rejected" &&
                      appt.change_request_status !== "Pending" ? (
                        editingApptId === appt.appointment_id ? (
                          <div className="client-inline-change">
                            <select
                              value={newSlotId}
                              onChange={(e) => setNewSlotId(e.target.value)}
                            >
                              <option value="">Select new slot</option>
                              {availableSlots.map((slot) => (
                                <option
                                  key={slot.availability_id}
                                  value={slot.availability_id}
                                >
                                  {slot.trainer_name} - {formatDate(slot.available_date)} (
                                  {formatTime(slot.start_time)})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="btn-accept"
                              onClick={() => handleScheduleChange(appt.appointment_id)}
                            >
                              Send
                            </button>
                            <button
                              type="button"
                              className="btn-close"
                              onClick={() => {
                                setEditingApptId(null);
                                setNewSlotId("");
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-review"
                            onClick={() => {
                              setEditingApptId(appt.appointment_id);
                              setNewSlotId("");
                            }}
                          >
                            Request Schedule Change
                          </button>
                        )
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ClientAppointments;