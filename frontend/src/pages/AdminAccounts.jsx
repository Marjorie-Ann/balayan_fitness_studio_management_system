import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import QrCodeModal from "../components/QrCodeModal";

function QrThumbnail({ code, onClick }) {
  const [imgUrl, setImgUrl] = useState("");

  useEffect(() => {
    if (!code) return;
    QRCode.toDataURL(code, { width: 120, margin: 1 })
      .then((url) => setImgUrl(url))
      .catch((err) => console.error(err));
  }, [code]);

  if (!code) return <span>-</span>;

  return (
    <div
      onClick={onClick}
      title="Click to enlarge / print QR"
      style={{
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        cursor: "pointer",
      }}
    >
      {imgUrl && (
        <img
          src={imgUrl}
          alt={code}
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "6px",
            border: "1px solid #e5e7eb",
            background: "#fff",
            padding: "2px",
          }}
        />
      )}
      <code style={{ fontSize: "11px", color: "#374151" }}>{code}</code>
    </div>
  );
}

export default function AdminAccounts() {
  const [roleTab, setRoleTab] = useState("Client");
  const [form, setForm] = useState({ full_name: "", email: "", contact_number: "", username: "", password: "" });
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedClientQr, setSelectedClientQr] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);

  const fetchUsers = async () => {
    try {
      const [usersRes, clientsRes] = await Promise.all([
        fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/users"),
        fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/clients"),
      ]);

      const usersData = await usersRes.json();
      const clientsData = await clientsRes.json();

      const rawUsers = usersRes.ok ? usersData.data || [] : [];
      const rawClients = clientsRes.ok ? clientsData.data || [] : [];

      // I-map ang client details (kasama ang qr_code at client_id) gamit ang user_id o full_name
      const clientByUserId = new Map();
      const clientByName = new Map();
      rawClients.forEach((c) => {
        if (c.user_id) clientByUserId.set(Number(c.user_id), c);
        if (c.full_name) clientByName.set(c.full_name.trim().toLowerCase(), c);
      });

      const mergedUsers = rawUsers.map((u) => {
        if (u.role !== "Client") return u;
        const matched =
          clientByUserId.get(Number(u.user_id)) ||
          clientByName.get((u.full_name || "").trim().toLowerCase()) ||
          {};
        return {
          ...u,
          client_id: u.client_id || matched.client_id,
          full_name: u.full_name || matched.full_name,
          email: u.email || matched.email,
          contact_number: u.contact_number || matched.contact_number,
          qr_code: u.qr_code || matched.qr_code,
        };
      });

      setUsers(mergedUsers);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleContactChange = (value) => {
    const digitsOnly = value.replace(/\D/g, "").slice(0, 11);
    setForm({ ...form, contact_number: digitsOnly });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    const cleanName = form.full_name.trim();
    const cleanEmail = form.email.trim().toLowerCase();
    const cleanUsername = form.username.trim();
    const cleanContact = form.contact_number.trim();

    if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(cleanEmail)) {
      setMessage({
        type: "error",
        text: "Email must be a valid @gmail.com address (e.g., juandelacruz@gmail.com).",
      });
      return;
    }

    if (!/^\d{11}$/.test(cleanContact)) {
      setMessage({
        type: "error",
        text: "Contact number must be exactly 11 digits (e.g., 09171234567).",
      });
      return;
    }

    if (users.some((u) => (u.username || "").toLowerCase() === cleanUsername.toLowerCase())) {
      setMessage({ type: "error", text: `Username "${cleanUsername}" is already taken.` });
      return;
    }

    if (users.some((u) => (u.email || "").toLowerCase() === cleanEmail)) {
      setMessage({ type: "error", text: `Email "${cleanEmail}" is already registered.` });
      return;
    }

    if (users.some((u) => (u.contact_number || "").trim() === cleanContact)) {
      setMessage({ type: "error", text: `Contact number "${cleanContact}" is already registered.` });
      return;
    }

    setLoading(true);
    try {
      const endpoint = roleTab === "Client" ? "/clients" : "/trainers";
      const res = await fetch(`[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          full_name: cleanName,
          email: cleanEmail,
          username: cleanUsername,
          contact_number: cleanContact,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to create account.");

      setMessage({ type: "success", text: data.message });
      setForm({ full_name: "", email: "", contact_number: "", username: "", password: "" });
      await fetchUsers();

      if (roleTab === "Client" && data.data) {
        setSelectedClientQr(data.data);
      }
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleViewQr = async (user) => {
    try {
      const qrCodeImage = await QRCode.toDataURL(user.qr_code, {
        width: 420,
        margin: 4,
        errorCorrectionLevel: "L",
      });
      setSelectedClientQr({
        client_id: user.client_id,
        full_name: user.full_name,
        qr_code: user.qr_code,
        qr_code_image: qrCodeImage,
      });
    } catch (err) {
      setMessage({ type: "error", text: "Failed to generate QR preview." });
    }
  };

  const handleDelete = async (userId, username) => {
    if (!window.confirm(`Delete account "${username}"?`)) return;
    try {
      const res = await fetch(`[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/users/${userId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setMessage({ type: "success", text: data.message });
      fetchUsers();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;

    const searchableText = [
      u.role,
      u.full_name,
      u.username,
      u.email,
      u.contact_number,
      u.qr_code,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(q);
  });

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: "24px" }}>Account Creation & Management</h1>

      {message.text && (
        <div style={{
          padding: "12px", borderRadius: "8px", marginBottom: "16px",
          background: message.type === "success" ? "#dcfce7" : "#fee2e2",
          color: message.type === "success" ? "#166534" : "#991b1b"
        }}>
          {message.text}
        </div>
      )}

      {/* Create Form Card */}
      <div style={cardStyle}>
        <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
          <button
            type="button"
            onClick={() => setRoleTab("Client")}
            style={roleTab === "Client" ? tabActive : tabInactive}
          >
            Create Client Account (with QR)
          </button>
          <button
            type="button"
            onClick={() => setRoleTab("Trainer")}
            style={roleTab === "Trainer" ? tabActive : tabInactive}
          >
            Create Trainer Account
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
          <input style={inputStyle} placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          <input
            style={inputStyle}
            type="email"
            placeholder="Email (@gmail.com only)"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <input
            style={inputStyle}
            type="tel"
            inputMode="numeric"
            maxLength={11}
            placeholder="Contact Number (11 digits)"
            value={form.contact_number}
            onChange={(e) => handleContactChange(e.target.value)}
            required
          />
          <input style={inputStyle} placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          <input style={inputStyle} type="password" placeholder="Password (min 8 chars + special)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <button type="submit" disabled={loading} style={btnPrimary}>
            {loading ? "Saving..." : `Save ${roleTab}`}
          </button>
        </form>
      </div>

      {/* Users Table */}
      <div style={{ ...cardStyle, marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>Registered Accounts</h3>
          <input
            style={{ ...inputStyle, width: "280px" }}
            placeholder="Search role, name, username, email, contact, QR..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                <th style={thTd}>Role</th>
                <th style={thTd}>Full Name</th>
                <th style={thTd}>Username</th>
                <th style={thTd}>Email / Contact</th>
                <th style={thTd}>QR Code</th>
                <th style={thTd}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.user_id} style={{ borderTop: "1px solid #e5e7eb" }}>
                  <td style={thTd}><strong>{u.role}</strong></td>
                  <td style={thTd}>{u.full_name}</td>
                  <td style={thTd}>{u.username}</td>
                  <td style={thTd}>{u.email || "-"}<br /><small style={{ color: "#6b7280" }}>{u.contact_number || ""}</small></td>
                  <td style={thTd}>
                    {u.role === "Client" && u.qr_code ? (
                      <QrThumbnail code={u.qr_code} onClick={() => handleViewQr(u)} />
                    ) : (
                      <span>-</span>
                    )}
                  </td>
                  <td style={thTd}>
                    <div style={{ display: "flex", gap: "6px" }}>
                      {u.role === "Client" && u.qr_code && (
                        <button type="button" onClick={() => handleViewQr(u)} style={btnSmallBlue}>View / Print QR</button>
                      )}
                      {u.role !== "Admin" && (
                        <button type="button" onClick={() => handleDelete(u.user_id, u.username)} style={btnSmallRed}>Delete</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr><td colSpan="6" style={{ ...thTd, textAlign: "center", color: "#6b7280" }}>No accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <QrCodeModal client={selectedClientQr} onClose={() => setSelectedClientQr(null)} />
    </div>
  );
}

const cardStyle = { background: "#fff", padding: "20px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" };
const inputStyle = { padding: "10px", border: "1px solid #d1d5db", borderRadius: "8px", fontSize: "14px" };
const btnPrimary = { padding: "10px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const tabActive = { padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const tabInactive = { padding: "8px 16px", background: "#e5e7eb", color: "#111827", border: "none", borderRadius: "8px", cursor: "pointer" };
const btnSmallBlue = { padding: "5px 10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" };
const btnSmallRed = { padding: "5px 10px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px", verticalAlign: "middle" };