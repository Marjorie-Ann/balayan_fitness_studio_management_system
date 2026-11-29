// Objective 2.4.1: Display fitness progress records
const ClientFitnessProgress = ({ records }) => {
  const formatDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const getBmiClass = (bmiVal) => {
    const bmi = parseFloat(bmiVal);
    if (bmi < 18.5) return "bmi-badge bmi-underweight";
    if (bmi < 25) return "bmi-badge bmi-normal";
    if (bmi < 30) return "bmi-badge bmi-overweight";
    return "bmi-badge bmi-obese";
  };

  if (!records || records.length === 0) {
    return (
      <div className="dash-box">
        <h3>Display Fitness Progress Records</h3>
        <p className="table-empty">No fitness progress records yet.</p>
      </div>
    );
  }

  const latest = records[0];

  return (
    <div className="dash-box">
      <h3>Display Fitness Progress Records</h3>

      <div className="client-progress-summary">
        <div className="client-info-tile">
          <span>Current Weight</span>
          <strong>{latest.weight_kg} kg</strong>
        </div>
        <div className="client-info-tile">
          <span>Current Height</span>
          <strong>{latest.height_cm} cm</strong>
        </div>
        <div className="client-info-tile">
          <span>Current BMI</span>
          <strong>
            {latest.bmi}{" "}
            <span className={getBmiClass(latest.bmi)}>BMI</span>
          </strong>
        </div>
      </div>

      <div className="table-scroll table-spaced">
        <table className="simple-table">
          <thead>
            <tr>
              <th>Date Recorded</th>
              <th>Height (cm)</th>
              <th>Weight (kg)</th>
              <th>BMI</th>
              <th>Trainer Remarks</th>
            </tr>
          </thead>
          <tbody>
            {records.map((rec) => (
              <tr key={rec.progress_id}>
                <td>{formatDate(rec.recorded_date)}</td>
                <td>{rec.height_cm} cm</td>
                <td>{rec.weight_kg} kg</td>
                <td>
                  <span className={getBmiClass(rec.bmi)}>{rec.bmi}</span>
                </td>
                <td>{rec.remarks || "No remarks"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ClientFitnessProgress;