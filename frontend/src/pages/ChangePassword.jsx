import { useState } from "react";
import FormContainer from "../components/FormContainer";
import HeaderContainer from "../components/HeaderContainer";

const ChangePassword = ({ onBackToSignIn, currentUser }) => {
  const [username, setUsername] = useState(currentUser?.username || "");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: "", text: "" });

    if (!username.trim() || !oldPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      setStatus({ type: "error", text: "Please fill in all fields." });
      return;
    }

    if (newPassword !== confirmPassword) {
      setStatus({ type: "error", text: "New passwords do not match." });
      return;
    }

    try {
      const savedUser = currentUser || JSON.parse(localStorage.getItem("bfs_user") || "null");

      // Check if logged-in user is a Client or verify client login first if coming from Sign In page
      let clientUserId = savedUser?.role?.toLowerCase() === "client" ? savedUser.user_id : null;

      if (!clientUserId) {
        const checkClient = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/client/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password: oldPassword }),
        });

        if (checkClient.ok) {
          const clientData = await checkClient.json();
          clientUserId = clientData.message?.user_id;
        }
      }

      if (clientUserId) {
        const clientRes = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/client/change-password", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: clientUserId,
            currentPassword: oldPassword,
            newPassword,
            confirmPassword,
          }),
        });

        const clientResult = await clientRes.json();

        if (clientRes.ok && clientResult.success) {
          setStatus({ type: "success", text: "Password updated successfully!" });
          setUsername("");
          setOldPassword("");
          setNewPassword("");
          setConfirmPassword("");
          setShowOldPassword(false);
          setShowNewPassword(false);
          setShowConfirmPassword(false);
          setTimeout(() => onBackToSignIn("Password updated successfully!"), 1200);
        } else {
          setStatus({ type: "error", text: clientResult.error || "Failed to update password." });
        }
        return;
      }

      // Default Trainer endpoint
      const res = await fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/trainer/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, oldPassword, newPassword, confirmPassword }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setStatus({ type: "success", text: "Password updated successfully!" });
        setUsername("");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setShowOldPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setTimeout(() => onBackToSignIn("Password updated successfully!"), 1200);
      } else {
        setStatus({ type: "error", text: data.error || "Failed to update password." });
      }
    } catch (err) {
      setStatus({ type: "error", text: "Cannot connect to Node.js backend server." });
    }
  };

  const renderEyeIcon = (isVisible) =>
    isVisible ? (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ) : (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );

  return (
    <FormContainer>
      <HeaderContainer subtitle="Change your password" />

      {status.text && (
        <p className={`status-message ${status.type}`}>{status.text}</p>
      )}

      <form onSubmit={handleSubmit} autoComplete="off" noValidate>
        <div className="input-fields">
          <label htmlFor="username">Username</label>
          <input
            type="text"
            id="username"
            name="trainer_username"
            placeholder="Enter your username"
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="input-fields">
          <label htmlFor="oldPassword">Current Password</label>
          <div className="password-wrapper">
            <input
              type={showOldPassword ? "text" : "password"}
              id="oldPassword"
              name="trainer_old_pass"
              placeholder="Enter current password"
              autoComplete="off"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
            />
            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowOldPassword(!showOldPassword)}
              aria-label={showOldPassword ? "Hide password" : "Show password"}
            >
              {renderEyeIcon(showOldPassword)}
            </button>
          </div>
        </div>

        <div className="input-fields">
          <label htmlFor="newPassword">New Password</label>
          <div className="password-wrapper">
            <input
              type={showNewPassword ? "text" : "password"}
              id="newPassword"
              name="trainer_new_pass"
              placeholder="Enter new password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowNewPassword(!showNewPassword)}
              aria-label={showNewPassword ? "Hide password" : "Show password"}
            >
              {renderEyeIcon(showNewPassword)}
            </button>
          </div>
        </div>

        <div className="input-fields">
          <label htmlFor="confirmPassword">Confirm New Password</label>
          <div className="password-wrapper">
            <input
              type={showConfirmPassword ? "text" : "password"}
              id="confirmPassword"
              name="trainer_confirm_pass"
              placeholder="Re-enter new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
            >
              {renderEyeIcon(showConfirmPassword)}
            </button>
          </div>
        </div>

        <div>
          <button type="submit">Save Password</button>
          <button type="button" onClick={() => onBackToSignIn("")}>
            {currentUser ? "Back" : "Back to Sign In"}
          </button>
        </div>
      </form>
    </FormContainer>
  );
};

export default ChangePassword;