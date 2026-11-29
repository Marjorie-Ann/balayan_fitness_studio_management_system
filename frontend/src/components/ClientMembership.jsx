// Objective 2.2.1: Display membership information
const ClientMembership = ({ memberships }) => {
  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (!memberships || memberships.length === 0) {
    return (
      <div className="dash-box">
        <h3>Display Membership Information</h3>
        <p className="table-empty">No membership records found.</p>
      </div>
    );
  }

  const current = memberships[0];
  const isActive = current.status === "Active";

  return (
    <div className="dash-box">
      <div className="dash-box-header-row">
        <h3>Display Membership Information</h3>
        <span className={isActive ? "client-badge-active" : "client-badge-expired"}>
          {current.status}
        </span>
      </div>

      <div className="client-membership-grid">
        <div className="client-info-tile">
          <span>Membership Plan</span>
          <strong>{current.membership_type}</strong>
        </div>
        <div className="client-info-tile">
          <span>Start Date</span>
          <strong>{formatDate(current.start_date)}</strong>
        </div>
        <div className="client-info-tile">
          <span>Expiration Date</span>
          <strong>{formatDate(current.expiration_date)}</strong>
        </div>
      </div>
    </div>
  );
};

export default ClientMembership;