import { useState, useEffect } from "react";
import FormContainer from "../components/FormContainer";
import HeaderContainer from "../components/HeaderContainer";

const SignInPage = ({
  onGoToChangePassword,
  onLoginSuccess,
  onBackToWelcome,
  initialMessage = "",
}) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState({
    type: initialMessage ? "success" : "",
    text: initialMessage,
  });

  useEffect(() => {
    if (initialMessage) {
      setStatus({ type: "success", text: initialMessage });
    }
  }, [initialMessage]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setStatus({ type: "", text: "" });

    if (!username.trim() || !password.trim()) {
      setStatus({
        type: "error",
        text: "Please sign in first. Please fill out your username and password.",
      });
      return;
    }

    const endpoints = [
      {
        url: "https://marked-plants-default-deutschland.trycloudflare.com/admin/login",
        defaultRole: "Admin",
      },
      {
        url: "https://marked-plants-default-deutschland.trycloudflare.com/trainer/login",
        defaultRole: "Trainer",
      },
      {
        url: "https://marked-plants-default-deutschland.trycloudflare.com/client/login",
        defaultRole: "Client",
      },
    ];

    try {
      let loggedInUser = null;
      let lastErrorMessage = "Invalid username or password.";

      for (const { url, defaultRole } of endpoints) {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });

        if (response.status === 404) continue;

        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          const textResponse = await response.text();
          console.error(`Non-JSON response from ${url}:`, textResponse);
          continue;
        }

        const data = await response.json();

        if (response.ok) {
          // Handles both trainer/admin format and client format (data.message object)
          const rawUser =
            data.data ||
            data.user ||
            data.trainer ||
            (typeof data.message === "object" ? data.message : data);

          loggedInUser = {
            ...rawUser,
            role: rawUser?.role || defaultRole,
          };
          break;
        } else {
          lastErrorMessage = data.error || data.message || lastErrorMessage;
          // Stop checking other portals if the account exists but is Inactive (403)
          if (response.status === 403) {
            break;
          }
        }
      }

      if (!loggedInUser) {
        setStatus({
          type: "error",
          text: lastErrorMessage,
        });
        setUsername("");
        setPassword("");
        setShowPassword(false);
        return;
      }

      // Save user session for dashboard and password updates
      localStorage.setItem("bfs_user", JSON.stringify(loggedInUser));

      setUsername("");
      setPassword("");
      setShowPassword(false);

      if (onLoginSuccess) {
        onLoginSuccess(loggedInUser);
      }
    } catch (error) {
      console.error("Sign in error:", error);
      setStatus({
        type: "error",
        text: "Cannot connect to server.",
      });
    }
  };

  return (
    <FormContainer>
      <HeaderContainer subtitle="Portal Sign In" />

      {status.text && (
        <p className={`status-message ${status.type}`}>{status.text}</p>
      )}

      <form onSubmit={handleSignIn} autoComplete="off" noValidate>
        <div className="input-fields">
          <label htmlFor="SignInUsername">Username</label>
          <input
            type="text"
            id="SignInUsername"
            name="SignInUsername"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="input-fields">
          <label htmlFor="SignInPassword">Password</label>
          <div className="password-wrapper">
            <input
              type={showPassword ? "text" : "password"}
              id="SignInPassword"
              name="SignInPassword"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div>
          <button type="submit">Sign In</button>
          <button type="button" onClick={onGoToChangePassword}>
            Change Password
          </button>
          {onBackToWelcome && (
            <button type="button" onClick={onBackToWelcome}>
              Go Back
            </button>
          )}
        </div>
      </form>
    </FormContainer>
  );
};

export default SignInPage;