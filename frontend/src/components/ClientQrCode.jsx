// Objective 2.2.2: Generate and display individual QR code
import { QRCodeCanvas } from "qrcode.react";

const ClientQrCode = ({ qrData, membership }) => {
  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const isActive = membership?.status === "Active";

  return (
    <div className="dash-box client-qr-wrapper">
      <h3>Generate and Display Individual QR Code</h3>
      <p className="client-subtext">
        Present this QR code at the front desk for gym attendance scanning.
      </p>

      {qrData && qrData.qr_code ? (
        <div className="client-qr-card">
          <div className="client-qr-frame">
            <QRCodeCanvas
              value={qrData.qr_code}
              size={240}
              bgColor="#ffffff"
              fgColor="#111111"
              level="H"
            />
          </div>

          <h2 className="client-qr-name">{qrData.full_name}</h2>
          <p className="client-qr-code-text">Code: {qrData.qr_code}</p>

          {membership ? (
            <div className="client-qr-membership">
              <span className={isActive ? "client-badge-active" : "client-badge-expired"}>
                {membership.status}
              </span>
              <p>
                Plan: <strong>{membership.membership_type}</strong> | Expires:{" "}
                <strong>{formatDate(membership.expiration_date)}</strong>
              </p>
            </div>
          ) : (
            <p className="form-error-msg">No active membership record found.</p>
          )}
        </div>
      ) : (
        <p className="table-empty">QR code is not yet available for this account.</p>
      )}
    </div>
  );
};

export default ClientQrCode;