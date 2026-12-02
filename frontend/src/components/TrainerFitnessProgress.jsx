import { useState, useEffect } from "react";

const calculateBmiInfo = (heightCm, weightKg) => {
  const h = Number(heightCm);
  const w = Number(weightKg);
  if (!h || !w || h <= 0 || w <= 0) return null;

  const bmi = w / Math.pow(h / 100, 2);
  let remarks = "Normal";
  if (bmi < 18.5) remarks = "Underweight";
  else if (bmi >= 25 && bmi < 30) remarks = "Overweight";
  else if (bmi >= 30) remarks = "Obese";

  return {
    value: bmi.toFixed(1),
    remarks,
  };
};

const getBmiRemarksFromValue = (bmiVal) => {
  const bmi = Number(bmiVal);
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obese";
};

const TrainerFitnessProgress = ({
  userId,
  dropdownClients,
  progressRecords,
  setProgressRecords,
  isExpanded = false,
}) => {
  const [progClientId, setProgClientId] = useState("");
  const [progHeight, setProgHeight] = useState("");
  const [progWeight, setProgWeight] = useState("");
  const [progError, setProgError] = useState("");

  useEffect(() => {
    if (dropdownClients.length > 0) {
      const exists = dropdownClients.some(
        (c) => Number(c.client_id) === Number(progClientId)
      );
      if (!exists) {
        setProgClientId(dropdownClients[0].client_id);
      }
    } else {
      setProgClientId("");
    }
  }, [dropdownClients, progClientId]);

  const liveBmi = calculateBmiInfo(progHeight, progWeight);

  const handleAddProgress = async (e) => {
    e.preventDefault();
    setProgError("");

    const res = await fetch(`http://localhost:3000/trainer/fitness-progress/${userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: progClientId,
        height_cm: progHeight,
        weight_kg: progWeight,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setProgError(data.error || "Failed to record fitness progress.");
      return;
    }

    setProgressRecords((prev) => [data, ...prev]);
    setProgHeight("");
    setProgWeight("");
  };

  const handleDeleteProgress = async (progressId) => {
    const res = await fetch(`http://localhost:3000/trainer/fitness-progress/${progressId}`, {
      method: "DELETE",
    });

    if (res.ok) {
      setProgressRecords((prev) =>
        prev.filter((r) => r.progress_id !== progressId)
      );
    }
  };

  return (
    <>
      <form className="progress-form" onSubmit={handleAddProgress}>
        <select
          value={progClientId}
          onChange={(e) => setProgClientId(Number(e.target.value))}
          required
        >
          {dropdownClients.length === 0 ? (
            <option value="">No accepted clients yet</option>
          ) : (
            dropdownClients.map((c) => (
              <option key={c.client_id} value={c.client_id}>
                {c.full_name}
              </option>
            ))
          )}
        </select>

        <input
          type="number"
          step="1"
          min="50"
          max="300"
          placeholder="Height (cm)"
          value={progHeight}
          onKeyDown={(e) => [".", ",", "e", "E", "+", "-"].includes(e.key) && e.preventDefault()}
          onChange={(e) => setProgHeight(e.target.value.replace(/\D/g, ""))}
          required
        />

        <input
          type="number"
          step="1"
          min="20"
          max="500"
          placeholder="Weight (kg)"
          value={progWeight}
          onKeyDown={(e) => [".", ",", "e", "E", "+", "-"].includes(e.key) && e.preventDefault()}
          onChange={(e) => setProgWeight(e.target.value.replace(/\D/g, ""))}
          required
        />

        <button
          type="submit"
          className="btn-review"
          disabled={dropdownClients.length === 0}
        >
          Add Record Progress
        </button>
      </form>

      <div className="bmi-preview-bar">
        <span>
          <strong>BMI Calculator:</strong>{" "}
          {liveBmi ? (
            <>
              <strong>{liveBmi.value}</strong>{" "}
              <span className={`bmi-badge bmi-${liveBmi.remarks.toLowerCase()}`}>
                {liveBmi.remarks}
              </span>
            </>
          ) : (
            "Enter height (cm) and weight (kg) to calculate BMI"
          )}
        </span>
      </div>

      {progError && <p className="form-error-msg">{progError}</p>}

      <div className={`table-scroll table-spaced ${isExpanded ? "table-scroll-expanded" : ""}`}>
        <table className="simple-table">
          <thead>
            <tr>
              <th>Client Name</th>
              <th>Date Recorded</th>
              <th>Height (cm)</th>
              <th>Weight (kg)</th>
              <th>BMI</th>
              <th>Remarks</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {progressRecords.length === 0 ? (
              <tr>
                <td colSpan="7" className="table-empty">
                  No fitness progress records yet.
                </td>
              </tr>
            ) : (
              progressRecords.map((rec) => {
                const hasStoredBmi = Number(rec.bmi) > 0;
                const fallback = calculateBmiInfo(rec.height_cm, rec.weight_kg);
                const bmiValue = hasStoredBmi
                  ? Number(rec.bmi).toFixed(1)
                  : fallback?.value || "-";
                const bmiRemarks =
                  rec.remarks ||
                  (hasStoredBmi
                    ? getBmiRemarksFromValue(rec.bmi)
                    : fallback?.remarks || "");

                return (
                  <tr key={rec.progress_id}>
                    <td>{rec.client_name}</td>
                    <td>{rec.recorded_date ? rec.recorded_date.split("T")[0] : ""}</td>
                    <td>{Math.round(Number(rec.height_cm))} cm</td>
                    <td>{Math.round(Number(rec.weight_kg))} kg</td>
                    <td>
                      <strong>{bmiValue}</strong>
                    </td>
                    <td>
                      {bmiRemarks ? (
                        <span
                          className={`bmi-badge bmi-${bmiRemarks.toLowerCase()}`}
                        >
                          {bmiRemarks}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <button
                        className="btn-reject"
                        onClick={() => handleDeleteProgress(rec.progress_id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default TrainerFitnessProgress;