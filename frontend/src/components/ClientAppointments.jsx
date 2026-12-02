// Objective 2.3.3: Appointment status and schedule change request
import { useState } from "react";

const ClientAppointments = ({ appointments, availableSlots, onScheduleChanged }) => {
  const [editingApptId, setEditingApptId] = useState(null);
  const [newSlotId, setNewSlotId] = useState("");
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });

  const normalizeDateStr = (dateVal) => {
    if (!dateVal) return "";
    if (typeof dateVal === "string" && /^\d{4}-\d{2}-\d{2}/.test(dateVal.trim())) {
      return dateVal.trim().slice(0, 10);
    }
    const d = new Date(dateVal);
    if (isNaN(d)) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const todayStr = normalizeDateStr(new Date());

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

  const handleCancelAppointment = async (appointmentId) => {
    setStatusMsg({ type: "", text: "" });
    if (!window.confirm("Are you sure you want to cancel this appointment?")) return;

    try {
      const res = await fetch(
        `http://localhost:3000/client/appointments/cancel/${appointmentId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
        }
      );

      const data = await res.json();

      if (res.ok && data.success) {
        setStatusMsg({
          type: "success",
          text: "Appointment cancelled successfully.",
        });
        if (onScheduleChanged) onScheduleChanged();
      } else {
        setStatusMsg({
          type: "error",
          text: data.error || "Failed to cancel appointment.",
        });
      }
    } catch (err) {
      setStatusMsg({ type: "error", text: "Server error while cancelling appointment." });
    }
  };

  return (
    <div className="dash-box">
      <h3>Appointment Status and Schedule Change Request</h3>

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
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appt) => {
                const apptStatus = appt.status || appt.appointment_status;
                const statusClass =
                  apptStatus === "Accepted"
                    ? "status-accepted"
                    : apptStatus === "Rejected" || apptStatus === "Cancelled"
                    ? "status-rejected"
                    : "status-pending";

                const currentApptDateStr = normalizeDateStr(appt.appointment_date);

                const sameTrainerSlots = (availableSlots || []).filter((slot) => {
                  const isSameTrainer =
                    appt.trainer_id && slot.trainer_id
                      ? Number(slot.trainer_id) === Number(appt.trainer_id)
                      : slot.trainer_name === appt.trainer_name;
                  const isDifferentSlot = slot.availability_id !== appt.availability_id;
                  const slotDateStr = normalizeDateStr(slot.available_date);
                  const isFutureUpcomingDate =
                    slotDateStr > currentApptDateStr && slotDateStr > todayStr;

                  return isSameTrainer && isDifferentSlot && isFutureUpcomingDate;
                });

                const canCancel =
                  apptStatus === "Pending" || apptStatus === "Accepted";
                const canRequestChange =
                  apptStatus === "Accepted" &&
                  appt.change_request_status !== "Pending";

                return (
                  <tr key={appt.appointment_id}>
                    <td>
                      <div>{appt.trainer_name}</div>
                      {appt.referred_by_trainer_name && (
                        <small style={{ color: "#b45309", display: "block", fontSize: "12px" }}>
                          Referred by {appt.referred_by_trainer_name}
                        </small>
                      )}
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
                      {apptStatus === "Accepted" &&
                        appt.change_request_status === "Pending" && (
                          <p className="client-change-note">
                            Reschedule: <span className="status-pending">Pending</span>
                          </p>
                        )}
                      {apptStatus === "Accepted" &&
                        appt.change_request_status === "Approved" && (
                          <p className="client-change-note">
                            Reschedule: <span className="status-accepted">Accepted</span>
                          </p>
                        )}
                      {apptStatus === "Accepted" &&
                        appt.change_request_status === "Declined" && (
                          <p className="client-change-note">
                            Reschedule: <span className="status-rejected">Rejected</span>
                          </p>
                        )}
                    </td>
                    <td>
                      {canCancel || canRequestChange ? (
                        editingApptId === appt.appointment_id ? (
                          <div className="client-inline-change">
                            <select
                              value={newSlotId}
                              onChange={(e) => setNewSlotId(e.target.value)}
                            >
                              <option value="">
                                {sameTrainerSlots.length > 0
                                  ? `Select new slot (${appt.trainer_name})`
                                  : "No other available slots"}
                              </option>
                              {sameTrainerSlots.map((slot) => (
                                <option
                                  key={slot.availability_id}
                                  value={slot.availability_id}
                                >
                                  {formatDate(slot.available_date)} (
                                  {formatTime(slot.start_time)} - {formatTime(slot.end_time)})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="btn-accept"
                              disabled={sameTrainerSlots.length === 0}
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
                              Close
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                            {canRequestChange && (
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
                            )}

                            {canCancel && (
                              <button
                                type="button"
                                className="btn-close"
                                onClick={() => handleCancelAppointment(appt.appointment_id)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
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