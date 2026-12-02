import { useState, useEffect } from "react";

const formatTime12Hour = (timeStr) => {
  if (!timeStr) return "";
  const [hoursStr, minutesStr] = String(timeStr).split(":");
  let hours = parseInt(hoursStr, 10);
  const minutes = minutesStr || "00";
  const period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${period}`;
};

const TrainerAvailability = ({
  userId,
  availability,
  setAvailability,
  trainersList = [],
  acceptedAppointments = [],
  isExpanded = false,
  onRefresh,
}) => {
  const [selectedTrainerId, setSelectedTrainerId] = useState("");
  const [availableDate, setAvailableDate] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("09:00");

  // Banner message state sa itaas
  const [bannerMessage, setBannerMessage] = useState(null);

  // Referral states
  const [selectedReferralApptId, setSelectedReferralApptId] = useState("");
  const [referToTrainerId, setReferToTrainerId] = useState("");
  const [referralReason, setReferralReason] = useState("");

  // Hanapin ang sariling trainer record ng naka-login na userId
  const loggedInTrainer = trainersList.find(
    (t) => Number(t.user_id) === Number(userId)
  );

  useEffect(() => {
    if (!bannerMessage) return;
    const timer = setTimeout(() => setBannerMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [bannerMessage]);

  useEffect(() => {
    if (loggedInTrainer) {
      setSelectedTrainerId(String(loggedInTrainer.trainer_id));
    } else if (trainersList.length > 0 && !selectedTrainerId) {
      setSelectedTrainerId(String(trainersList[0].trainer_id));
    }
  }, [loggedInTrainer, trainersList, selectedTrainerId]);

  useEffect(() => {
    if (acceptedAppointments.length > 0 && !selectedReferralApptId) {
      setSelectedReferralApptId(String(acceptedAppointments[0].appointment_id));
    }
  }, [acceptedAppointments, selectedReferralApptId]);

  const selectedApptObj = acceptedAppointments.find(
    (app) => String(app.appointment_id) === String(selectedReferralApptId)
  );

  const eligibleTargetTrainers = trainersList.filter(
    (t) =>
      (!selectedApptObj || Number(t.trainer_id) !== Number(selectedApptObj.trainer_id)) &&
      Number(t.active_clients || 0) < 35
  );

  useEffect(() => {
    if (
      eligibleTargetTrainers.length > 0 &&
      !eligibleTargetTrainers.some((t) => String(t.trainer_id) === String(referToTrainerId))
    ) {
      setReferToTrainerId(String(eligibleTargetTrainers[0].trainer_id));
    }
  }, [eligibleTargetTrainers, referToTrainerId]);

  const handleAddSlot = async (e) => {
    e.preventDefault();
    const targetTrainerId = loggedInTrainer
      ? Number(loggedInTrainer.trainer_id)
      : Number(selectedTrainerId);

    if (!targetTrainerId || !availableDate || !startTime || !endTime) {
      setBannerMessage({
        type: "error",
        text: "Please fill in trainer, date, start time, and end time.",
      });
      return;
    }

    const res = await fetch(`http://localhost:3000/trainer/availability/${userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trainer_id: targetTrainerId,
        available_date: availableDate,
        start_time: startTime,
        end_time: endTime,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setBannerMessage({
        type: "error",
        text: data.error || "Failed to add availability slot.",
      });
      return;
    }

    const chosenTrainer = trainersList.find(
      (t) => Number(t.trainer_id) === targetTrainerId
    );
    const trainerLabel = chosenTrainer?.full_name || data.full_name || "Trainer";

    const newSlot = {
      availability_id: data.availability_id || Date.now(),
      trainer_id: targetTrainerId,
      user_id: Number(userId),
      full_name: trainerLabel,
      available_date: availableDate,
      start_time: `${startTime}:00`,
      end_time: `${endTime}:00`,
      slot_status: "Available",
    };

    if (setAvailability) {
      setAvailability((prev) => [newSlot, ...prev]);
    }

    setBannerMessage({
      type: "success",
      text: `Availability slot added successfully! (${trainerLabel} — ${availableDate}, ${formatTime12Hour(startTime)} - ${formatTime12Hour(endTime)})`,
    });

    setAvailableDate("");
    if (onRefresh) onRefresh();
  };

  const handleDeleteSlot = async (availabilityId) => {
    if (!window.confirm("Are you sure you want to delete this available slot?")) {
      return;
    }

    const res = await fetch(`http://localhost:3000/trainer/availability/${availabilityId}`, {
      method: "DELETE",
    });

    const data = await res.json();
    if (!res.ok) {
      setBannerMessage({
        type: "error",
        text: data.error || "Failed to delete slot.",
      });
      return;
    }

    if (setAvailability) {
      setAvailability((prev) =>
        prev.filter((slot) => slot.availability_id !== availabilityId)
      );
    }

    setBannerMessage({
      type: "success",
      text: "Availability slot deleted successfully.",
    });

    if (onRefresh) onRefresh();
  };

  const handleReferClient = async (e) => {
    e.preventDefault();
    if (!selectedReferralApptId || !referToTrainerId || !referralReason.trim()) {
      setBannerMessage({
        type: "error",
        text: "Please select an appointment, target trainer, and enter a referral reason.",
      });
      return;
    }

    const res = await fetch(
      `http://localhost:3000/trainer/refer-client/${selectedReferralApptId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          new_trainer_id: Number(referToTrainerId),
          referral_reason: referralReason.trim(),
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      setBannerMessage({
        type: "error",
        text: data.error || "Failed to refer client.",
      });
      return;
    }

    setBannerMessage({
      type: "success",
      text: data.message || "Client successfully referred!",
    });

    setReferralReason("");
    setSelectedReferralApptId("");
    if (onRefresh) onRefresh();
  };

  return (
    <div>
      {/* Top Message Banner */}
      {bannerMessage && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: "14px",
            borderRadius: "6px",
            fontWeight: "600",
            fontSize: "0.9rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor:
              bannerMessage.type === "success" ? "#e6f7ed" : "#fdecea",
            color: bannerMessage.type === "success" ? "#1e7e34" : "#b71c1c",
            border:
              bannerMessage.type === "success"
                ? "1px solid #a3d9b1"
                : "1px solid #f5c2c7",
          }}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "inherit",
              fontWeight: "bold",
              cursor: "pointer",
              marginLeft: "12px",
              fontSize: "1rem",
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* Add Trainer Availability Form */}
      <form className="inline-form" onSubmit={handleAddSlot}>
        <select
          value={selectedTrainerId}
          onChange={(e) => {
            if (
              loggedInTrainer &&
              Number(e.target.value) !== Number(loggedInTrainer.trainer_id)
            ) {
              return;
            }
            setSelectedTrainerId(e.target.value);
          }}
          required
        >
          {trainersList.length === 0 ? (
            <option value="">No trainers available</option>
          ) : (
            trainersList.map((t) => {
              const isOwnTrainer =
                !loggedInTrainer ||
                Number(t.trainer_id) === Number(loggedInTrainer.trainer_id);
              return (
                <option
                  key={t.trainer_id}
                  value={t.trainer_id}
                  disabled={!isOwnTrainer}
                >
                  {t.full_name} ({t.active_clients || 0}/35 Clients)
                </option>
              );
            })
          )}
        </select>

        <input
          type="date"
          value={availableDate}
          onChange={(e) => setAvailableDate(e.target.value)}
          required
        />

        <input
          type="time"
          min="06:00"
          max="22:00"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          required
        />

        <span>to</span>

        <input
          type="time"
          min="06:00"
          max="22:00"
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
          required
        />

        <button type="submit" className="btn-gold">
          Add Slot
        </button>
      </form>

      {/* Availability Table */}
      <div className={`table-scroll ${isExpanded ? "table-scroll-expanded" : ""}`}>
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
                  No availability slots found.
                </td>
              </tr>
            ) : (
              availability.map((slot) => {
                const isBooked = slot.slot_status === "Booked";
                const isOwnSlot =
                  !loggedInTrainer ||
                  Number(slot.trainer_id) === Number(loggedInTrainer.trainer_id);

                return (
                  <tr key={slot.availability_id}>
                    <td>{slot.full_name}</td>
                    <td>
                      {slot.available_date ? slot.available_date.split("T")[0] : ""}
                    </td>
                    <td>
                      {formatTime12Hour(slot.start_time)} -{" "}
                      {formatTime12Hour(slot.end_time)}
                    </td>
                    <td>
                      <strong
                        className={
                          isBooked ? "status-pending" : "status-accepted"
                        }
                      >
                        {slot.slot_status}
                      </strong>
                    </td>
                    <td>
                      {isBooked ? (
                        <span>Booked</span>
                      ) : isOwnSlot ? (
                        <button
                          type="button"
                          className="btn-reject"
                          onClick={() => handleDeleteSlot(slot.availability_id)}
                        >
                          Delete
                        </button>
                      ) : (
                        <span style={{ color: "#888", fontSize: "0.85rem" }}>
                          View Only
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Refer Accepted Client to Another Trainer */}
      <div
        className="referral-section"
        style={{ marginTop: "20px", paddingTop: "15px", borderTop: "1px solid #eee" }}
      >
        <h4>Refer Accepted Client to Another Trainer</h4>
        <p style={{ fontSize: "0.85rem", color: "#666", marginBottom: "10px" }}>
          Transfer an accepted client schedule to another trainer in case of emergency or schedule conflict.
        </p>

        <form className="inline-form" onSubmit={handleReferClient}>
          <select
            value={selectedReferralApptId}
            onChange={(e) => setSelectedReferralApptId(e.target.value)}
            disabled={acceptedAppointments.length === 0}
          >
            {acceptedAppointments.length === 0 ? (
              <option value="">No accepted appointments available</option>
            ) : (
              acceptedAppointments.map((app) => (
                <option key={app.appointment_id} value={app.appointment_id}>
                  {app.full_name} ({app.appointment_date ? app.appointment_date.split("T")[0] : ""}) - Current: {app.trainer_name}
                </option>
              ))
            )}
          </select>

          <select
            value={referToTrainerId}
            onChange={(e) => setReferToTrainerId(e.target.value)}
            disabled={eligibleTargetTrainers.length === 0}
          >
            {eligibleTargetTrainers.length === 0 ? (
              <option value="">No eligible trainers</option>
            ) : (
              eligibleTargetTrainers.map((t) => (
                <option key={t.trainer_id} value={t.trainer_id}>
                  Refer to: {t.full_name} ({t.active_clients || 0}/35 Clients)
                </option>
              ))
            )}
          </select>

          <input
            type="text"
            placeholder="Reason for referral (e.g. Emergency)"
            value={referralReason}
            onChange={(e) => setReferralReason(e.target.value)}
            disabled={acceptedAppointments.length === 0}
            required
          />

          <button
            type="submit"
            className="btn-gold"
            disabled={acceptedAppointments.length === 0 || eligibleTargetTrainers.length === 0}
          >
            Refer Client
          </button>
        </form>
      </div>
    </div>
  );
};

export default TrainerAvailability;