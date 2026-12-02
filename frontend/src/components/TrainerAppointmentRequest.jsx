// Objective 2.3.1: Display trainer availability
// Objective 2.3.2: Implement appointment request
import { useState } from "react";

const AUTO_REJECT_REASON = "Trainer is unavailable, please choose another trainer";

const TrainerAppointmentRequest = ({ clientId, slots, appointments = [], onAppointmentBooked }) => {
  const [selectedTrainer, setSelectedTrainer] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const rejectedTrainerIds = new Set(
    (appointments || [])
      .filter((appt) => {
        const status = appt.status || appt.appointment_status;
        const reason = (appt.rejection_reason || "").trim();
        return status === "Rejected" && reason !== "" && reason !== AUTO_REJECT_REASON;
      })
      .map((appt) => String(appt.trainer_id))
  );

  const rejectedTrainerNames = new Set(
    (appointments || [])
      .filter((appt) => {
        const status = appt.status || appt.appointment_status;
        const reason = (appt.rejection_reason || "").trim();
        return status === "Rejected" && reason !== "" && reason !== AUTO_REJECT_REASON;
      })
      .map((appt) => (appt.trainer_name || "").toLowerCase().trim())
  );

  const allowedSlots = (slots || []).filter((slot) => {
    const isIdRejected = slot.trainer_id && rejectedTrainerIds.has(String(slot.trainer_id));
    const isNameRejected =
      slot.trainer_name && rejectedTrainerNames.has(slot.trainer_name.toLowerCase().trim());
    return !isIdRejected && !isNameRejected;
  });

  // Extract unique trainers from available slots
  const trainers = Array.from(
    new Map(allowedSlots.map((s) => [s.trainer_id, s.trainer_name])).entries()
  );

  const filteredSlots = selectedTrainer
    ? allowedSlots.filter((s) => String(s.trainer_id) === String(selectedTrainer))
    : allowedSlots;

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

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });

    if (!selectedSlotId) {
      setFeedback({ type: "error", text: "Please select an available date and time slot." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("http://localhost:3000/client/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          availability_id: parseInt(selectedSlotId, 10),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setFeedback({
          type: "success",
          text: "Appointment request submitted successfully! Status: Pending.",
        });
        setSelectedSlotId("");
        if (onAppointmentBooked) onAppointmentBooked();
      } else {
        // Displays backend error (e.g. expired membership, duplicate request, or slot taken)
        setFeedback({
          type: "error",
          text: data.error || "Unable to submit appointment request.",
        });
      }
    } catch (err) {
      setFeedback({ type: "error", text: "Server error while booking appointment." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dash-box">
      <h3>Trainer Availability & Appointment Request</h3>

      {allowedSlots.length === 0 ? (
        <p className="table-empty">No available trainer slots at the moment.</p>
      ) : (
        <>
          <form className="client-appt-form" onSubmit={handleRequestSubmit}>
            <select
              value={selectedTrainer}
              onChange={(e) => {
                setSelectedTrainer(e.target.value);
                setSelectedSlotId("");
              }}
            >
              <option value="">All Available Trainers</option>
              {trainers.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={selectedSlotId}
              onChange={(e) => setSelectedSlotId(e.target.value)}
            >
              <option value="">Select Available Date & Time Slot</option>
              {filteredSlots.map((slot) => (
                <option key={slot.availability_id} value={slot.availability_id}>
                  {slot.trainer_name} — {formatDate(slot.available_date)} (
                  {formatTime(slot.start_time)} - {formatTime(slot.end_time)})
                </option>
              ))}
            </select>

            <button type="submit" className="btn-gold" disabled={submitting}>
              {submitting ? "Submitting..." : "Request Appointment"}
            </button>
          </form>

          {feedback.text && (
            <p className={feedback.type === "error" ? "form-error-msg" : "client-success-msg"}>
              {feedback.text}
            </p>
          )}

          {filteredSlots.length === 0 ? (
            <p className="table-empty">Selected trainer has no available slots.</p>
          ) : (
            <div className="table-scroll table-spaced">
              <table className="simple-table">
                <thead>
                  <tr>
                    <th>Trainer</th>
                    <th>Available Date</th>
                    <th>Time Slot</th>
                    <th>Select</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSlots.map((slot) => (
                    <tr key={slot.availability_id}>
                      <td>{slot.trainer_name}</td>
                      <td>{formatDate(slot.available_date)}</td>
                      <td>
                        {formatTime(slot.start_time)} - {formatTime(slot.end_time)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-review"
                          onClick={() => setSelectedSlotId(String(slot.availability_id))}
                        >
                          {String(selectedSlotId) === String(slot.availability_id)
                            ? "Selected"
                            : "Choose"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TrainerAppointmentRequest;