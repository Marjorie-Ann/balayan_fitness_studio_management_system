import { useState, useEffect } from "react";

const formatTime = (timeStr) => {
  if (!timeStr) return "";
  const [hourStr, minuteStr] = timeStr.split(":");
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minuteStr} ${ampm}`;
};

const TrainerAvailability = ({
  userId,
  availability,
  setAvailability,
  trainersList,
  acceptedAppointments,
  isExpanded = false,
  onRefresh,
}) => {
  const [selectedTrainerId, setSelectedTrainerId] = useState("");
  const [availDate, setAvailDate] = useState("");
  const [availStart, setAvailStart] = useState("08:00");
  const [availEnd, setAvailEnd] = useState("09:00");
  const [availError, setAvailError] = useState("");

  const [referAppointmentId, setReferAppointmentId] = useState("");
  const [referNewTrainerId, setReferNewTrainerId] = useState("");
  const [referReason, setReferReason] = useState("");
  const [referError, setReferError] = useState("");
  const [referSuccess, setReferSuccess] = useState("");

  const now = new Date();
  const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  // Default selected trainer sa Add Slot dropdown
  useEffect(() => {
    if (trainersList.length > 0) {
      const exists = trainersList.some(
        (t) => Number(t.trainer_id) === Number(selectedTrainerId)
      );
      if (!exists) {
        const current = trainersList.find(
          (t) => Number(t.user_id) === Number(userId) && Number(t.active_clients) < 35
        );
        const firstAvailable = trainersList.find((t) => Number(t.active_clients) < 35);
        setSelectedTrainerId(
          current
            ? current.trainer_id
            : firstAvailable
            ? firstAvailable.trainer_id
            : trainersList[0].trainer_id
        );
      }
    }
  }, [trainersList, userId, selectedTrainerId]);

  // Sync default selected appointment sa Referral dropdown
  useEffect(() => {
    if (acceptedAppointments.length > 0) {
      const exists = acceptedAppointments.some(
        (a) => Number(a.appointment_id) === Number(referAppointmentId)
      );
      if (!exists) {
        setReferAppointmentId(acceptedAppointments[0].appointment_id);
      }
    } else {
      setReferAppointmentId("");
    }
  }, [acceptedAppointments, referAppointmentId]);

  const selectedReferralApp = acceptedAppointments.find(
    (a) => Number(a.appointment_id) === Number(referAppointmentId)
  );
  const referralTrainerOptions = trainersList.filter(
    (t) => Number(t.trainer_id) !== Number(selectedReferralApp?.trainer_id)
  );

  useEffect(() => {
    if (referralTrainerOptions.length > 0) {
      const exists = referralTrainerOptions.some(
        (t) => Number(t.trainer_id) === Number(referNewTrainerId)
      );
      if (!exists) {
        const firstOpen = referralTrainerOptions.find(
          (t) => Number(t.active_clients) < 35
        );
        setReferNewTrainerId(
          firstOpen ? firstOpen.trainer_id : referralTrainerOptions[0].trainer_id
        );
      }
    } else {
      setReferNewTrainerId("");
    }
  }, [referralTrainerOptions, referNewTrainerId]);

  const handleAddAvailability = async (e) => {
    e.preventDefault();
    setAvailError("");

    const res = await fetch(`http://localhost:3000/trainer/availability/${userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trainer_id: selectedTrainerId,
        available_date: availDate,
        start_time: availStart,
        end_time: availEnd,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setAvailError(data.error || "Failed to add schedule.");
      return;
    }

    setAvailability((prev) => [...prev, data]);
    setAvailDate("");
  };

  const handleDeleteAvailability = async (availabilityId) => {
    const res = await fetch(`http://localhost:3000/trainer/availability/${availabilityId}`, {
      method: "DELETE",
    });

    if (res.ok) {
      setAvailability((prev) =>
        prev.filter((s) => s.availability_id !== availabilityId)
      );
    }
  };

  const handleReferClient = async (e) => {
    e.preventDefault();
    setReferError("");
    setReferSuccess("");

    const res = await fetch(
      `http://localhost:3000/trainer/refer-client/${referAppointmentId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          new_trainer_id: referNewTrainerId,
          referral_reason: referReason,
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      setReferError(data.error || "Failed to refer client.");
      return;
    }

    setReferSuccess(data.message || "Client referred successfully.");
    setReferReason("");
    if (onRefresh) onRefresh();
  };

  return (
    <>
      <form className="avail-form" onSubmit={handleAddAvailability}>
        <select
          value={selectedTrainerId}
          onChange={(e) => setSelectedTrainerId(Number(e.target.value))}
          required
        >
          {trainersList.map((t) => {
            const count = Number(t.active_clients || 0);
            const isFull = count >= 35;
            return (
              <option key={t.trainer_id} value={t.trainer_id} disabled={isFull}>
                {t.full_name} ({count}/35 Clients{isFull ? " - FULL" : ""})
              </option>
            );
          })}
        </select>

        <input
          type="date"
          min={todayDate}
          value={availDate}
          onChange={(e) => setAvailDate(e.target.value)}
          required
        />
        <input
          type="time"
          min="06:00"
          max="22:00"
          value={availStart}
          onChange={(e) => setAvailStart(e.target.value)}
          required
        />
        <span>to</span>
        <input
          type="time"
          min="06:00"
          max="22:00"
          value={availEnd}
          onChange={(e) => setAvailEnd(e.target.value)}
          required
        />
        <button type="submit" className="btn-review">Add Slot</button>
      </form>

      {availError && <p className="form-error-msg">{availError}</p>}

      <div className={`table-scroll table-spaced ${isExpanded ? "table-scroll-expanded" : ""}`}>
        <table className="simple-table">
          <thead>
            <tr>
              <th>Trainer Name</th>
              <th>Available Date</th>
              <th>Time Slot</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {availability.length === 0 ? (
              <tr>
                <td colSpan="5" className="table-empty">
                  No availability schedules added yet.
                </td>
              </tr>
            ) : (
              availability.map((slot) => (
                <tr key={slot.availability_id}>
                  <td>{slot.full_name}</td>
                  <td>{slot.available_date.split("T")[0]}</td>
                  <td>
                    {formatTime(slot.start_time)} - {formatTime(slot.end_time)}
                  </td>
                  <td>
                    <strong
                      className={
                        slot.slot_status === "Available"
                          ? "status-available"
                          : "status-booked"
                      }
                    >
                      {slot.slot_status}
                    </strong>
                  </td>
                  <td>
                    {slot.slot_status === "Available" ? (
                      <button
                        className="btn-reject"
                        onClick={() => handleDeleteAvailability(slot.availability_id)}
                      >
                        Delete
                      </button>
                    ) : (
                      <span>Booked</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* CLIENT REFERRAL TO ANOTHER TRAINER */}
      <div className="referral-section">
        <h4>Refer Accepted Client to Another Trainer</h4>
        <p className="client-subtext">
          Transfer an accepted client schedule to another trainer in case of emergency or schedule conflict.
        </p>

        <form className="referral-form" onSubmit={handleReferClient}>
          <select
            value={referAppointmentId}
            onChange={(e) => setReferAppointmentId(Number(e.target.value))}
            disabled={acceptedAppointments.length === 0}
            required
          >
            {acceptedAppointments.length === 0 ? (
              <option value="">No accepted appointments available</option>
            ) : (
              acceptedAppointments.map((app) => {
                const dateStr = app.appointment_date
                  ? app.appointment_date.split("T")[0]
                  : "";
                const timeRange =
                  app.start_time && app.end_time
                    ? ` | ${formatTime(app.start_time)} - ${formatTime(app.end_time)}`
                    : "";
                return (
                  <option key={app.appointment_id} value={app.appointment_id}>
                    {app.full_name} ({dateStr}
                    {timeRange}) - Current: {app.trainer_name}
                  </option>
                );
              })
            )}
          </select>

          <select
            value={referNewTrainerId}
            onChange={(e) => setReferNewTrainerId(Number(e.target.value))}
            disabled={
              acceptedAppointments.length === 0 ||
              referralTrainerOptions.length === 0
            }
            required
          >
            {referralTrainerOptions.length === 0 ? (
              <option value="">No other trainers available</option>
            ) : (
              referralTrainerOptions.map((t) => {
                const count = Number(t.active_clients || 0);
                const isFull = count >= 35;
                return (
                  <option
                    key={t.trainer_id}
                    value={t.trainer_id}
                    disabled={isFull}
                  >
                    Refer to: {t.full_name} ({count}/35 Clients
                    {isFull ? " - FULL" : ""})
                  </option>
                );
              })
            )}
          </select>

          <input
            type="text"
            placeholder="Reason for referral (e.g. Emergency)"
            value={referReason}
            onChange={(e) => setReferReason(e.target.value)}
            disabled={acceptedAppointments.length === 0}
            required
          />

          <button
            type="submit"
            className="btn-review"
            disabled={
              acceptedAppointments.length === 0 ||
              referralTrainerOptions.length === 0
            }
          >
            Refer Client
          </button>
        </form>

        {referError && <p className="form-error-msg">{referError}</p>}
        {referSuccess && <p className="client-success-msg">{referSuccess}</p>}
      </div>
    </>
  );
};

export default TrainerAvailability;