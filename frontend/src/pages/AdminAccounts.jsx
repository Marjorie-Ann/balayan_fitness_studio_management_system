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
            border: "1px solid #d6cfc0",
            background: "#fff",
            padding: "2px",
          }}
        />
      )}
      <code style={{ fontSize: "11px", color: "#4b5563" }}>{code}</code>
    </div>
  );
}

export default function AdminAccounts() {
  const [roleTab, setRoleTab] = useState("Client");
  const [form, setForm] = useState({ full_name: "", email: "", contact_number: "", username: "", password: "" });
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedClientQr, setSelectedClientQr] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ full_name: "", email: "", contact_number: "", username: "" });
  const [editLoading, setEditLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);

  const fetchUsers = async () => {
    try {
      const [usersRes, clientsRes] = await Promise.all([
        fetch("http://localhost:3000/admin/users"),
        fetch("http://localhost:3000/admin/clients"),
      ]);

      const usersData = await usersRes.json();
      const clientsData = await clientsRes.json();

      const rawUsers = usersRes.ok ? usersData.data || [] : [];
      const rawClients = clientsRes.ok ? clientsData.data || [] : [];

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

  const handleEditContactChange = (value) => {
    const digitsOnly = value.replace(/\D/g, "").slice(0, 11);
    setEditForm({ ...editForm, contact_number: digitsOnly });
  };

  const openEditModal = (user) => {
    setMessage({ type: "", text: "" });
    setEditingUser(user);
    setEditForm({
      full_name: user.full_name || "",
      email: user.email || "",
      contact_number: user.contact_number || "",
      username: user.username || "",
    });
  };

  const handleUpdateAccount = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setMessage({ type: "", text: "" });

    const cleanName = editForm.full_name.trim();
    const cleanEmail = editForm.email.trim().toLowerCase();
    const cleanUsername = editForm.username.trim();
    const cleanContact = editForm.contact_number.trim();

    if (!cleanName || !cleanEmail || !cleanContact || !cleanUsername) {
      setMessage({ type: "error", text: "All fields are required when editing an account." });
      return;
    }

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

    if (
      users.some(
        (u) =>
          Number(u.user_id) !== Number(editingUser.user_id) &&
          (u.username || "").toLowerCase() === cleanUsername.toLowerCase()
      )
    ) {
      setMessage({ type: "error", text: `Username "${cleanUsername}" is already taken.` });
      return;
    }

    if (
      users.some(
        (u) =>
          Number(u.user_id) !== Number(editingUser.user_id) &&
          (u.email || "").toLowerCase() === cleanEmail
      )
    ) {
      setMessage({ type: "error", text: `Email "${cleanEmail}" is already registered.` });
      return;
    }

    if (
      users.some(
        (u) =>
          Number(u.user_id) !== Number(editingUser.user_id) &&
          (u.contact_number || "").trim() === cleanContact
      )
    ) {
      setMessage({ type: "error", text: `Contact number "${cleanContact}" is already registered.` });
      return;
    }

    setEditLoading(true);
    try {
      const res = await fetch(`http://localhost:3000/admin/users/${editingUser.user_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: cleanName,
          email: cleanEmail,
          contact_number: cleanContact,
          username: cleanUsername,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update account.");

      setMessage({ type: "success", text: data.message || "Account details updated." });
      setEditingUser(null);
      await fetchUsers();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setEditLoading(false);
    }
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
      const res = await fetch(`http://localhost:3000/admin${endpoint}`, {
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

  const handleToggleAccountStatus = async (user) => {
    const isInactive = user.account_status === "Inactive";
    const actionWord = isInactive ? "Activate" : "Deactivate";
    if (!window.confirm(`${actionWord} account "${user.username}"?`)) return;

    try {
      const res = await fetch(`http://localhost:3000/admin/users/${user.user_id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setMessage({ type: "success", text: data.message });
      fetchUsers();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  const ROLE_PRIORITY = {
    Client: 1,
    Trainer: 2,
    Admin: 3,
  };

  const filteredUsers = users
    .filter((u) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;

      const searchableText = [
        u.role,
        u.account_status,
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
    })
    .sort((a, b) => {
      const aRole = ROLE_PRIORITY[a.role] || 4;
      const bRole = ROLE_PRIORITY[b.role] || 4;
      if (aRole !== bRole) return aRole - bRole;

      const aInactive = a.account_status === "Inactive" ? 1 : 0;
      const bInactive = b.account_status === "Inactive" ? 1 : 0;
      if (aInactive !== bInactive) return aInactive - bInactive;

      return Number(b.user_id || 0) - Number(a.user_id || 0);
    });

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: "24px", color: "#1f2226" }}>Account Creation & Management</h1>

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
          <input style={inputStyle} type="password" placeholder="Password(min 8 chars + special)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <button type="submit" disabled={loading} style={btnPrimary}>
            {loading ? "Saving..." : `Save ${roleTab}`}
          </button>
        </form>
      </div>

      {/* Users Table */}
      <div style={{ ...cardStyle, marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0, color: "#1f2226" }}>Registered Accounts</h3>
          <input
            style={{ ...inputStyle, width: "280px" }}
            placeholder="Search role, name, username, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "#faf8f3", textAlign: "left", borderBottom: "2px solid #e2d8be" }}>
                <th style={{ ...thTd, color: "#9a7416" }}>Role</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Full Name</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Username</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Email / Contact</th>
                <th style={{ ...thTd, color: "#9a7416" }}>QR Code</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => {
                const isInactive = u.account_status === "Inactive";
                return (
                  <tr
                    key={u.user_id}
                    style={{
                      borderTop: "1px solid #efece4",
                      opacity: isInactive ? 0.72 : 1,
                    }}
                  >
                    <td style={thTd}>
                      <strong style={{ color: "#1f2226" }}>{u.role}</strong>
                      {u.role !== "Admin" && (
                        <div style={{ marginTop: "4px" }}>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: "600",
                              padding: "2px 8px",
                              borderRadius: "999px",
                              background: isInactive ? "#fee2e2" : "#dcfce7",
                              color: isInactive ? "#991b1b" : "#166534",
                            }}
                          >
                            {u.account_status || "Active"}
                          </span>
                        </div>
                      )}
                    </td>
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
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        {u.role === "Client" && u.qr_code && (
                          <button type="button" onClick={() => handleViewQr(u)} style={btnSmallBlue}>View / Print QR</button>
                        )}
                        {u.role !== "Admin" && !isInactive && (
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            style={btnSmallAmber}
                          >
                            Edit
                          </button>
                        )}
                        {u.role !== "Admin" && (
                          <button
                            type="button"
                            onClick={() => handleToggleAccountStatus(u)}
                            style={isInactive ? btnSmallGreen : btnSmallRed}
                          >
                            {isInactive ? "Activate" : "Deactivate"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr><td colSpan="6" style={{ ...thTd, textAlign: "center", color: "#6b7280" }}>No accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Account Modal */}
      {editingUser && (
        <div
          onClick={() => setEditingUser(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(24, 24, 27, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              padding: "24px",
              borderRadius: "12px",
              border: "1px solid #e5e0d5",
              borderTop: "4px solid #c59b27",
              width: "100%",
              maxWidth: "420px",
              boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
              color: "#1f2226",
            }}
          >
            <h3 style={{ margin: "0 0 4px", fontSize: "18px" }}>
              Edit {editingUser.role} Account
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#6b7280" }}>
              Password updates are managed directly by the {editingUser.role.toLowerCase()} for security.
            </p>

            <form onSubmit={handleUpdateAccount} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={modalLabelStyle}>Full Name</label>
                <input
                  style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
                  placeholder="Full Name"
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  required
                />
              </div>

              <div>
                <label style={modalLabelStyle}>Email (@gmail.com only)</label>
                <input
                  style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
                  type="email"
                  placeholder="Email (@gmail.com only)"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  required
                />
              </div>

              <div>
                <label style={modalLabelStyle}>Contact Number (11 digits)</label>
                <input
                  style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  placeholder="Contact Number (11 digits)"
                  value={editForm.contact_number}
                  onChange={(e) => handleEditContactChange(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={modalLabelStyle}>Username</label>
                <input
                  style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
                  placeholder="Username"
                  value={editForm.username}
                  onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  style={btnCancel}
                >
                  Cancel
                </button>
                <button type="submit" disabled={editLoading} style={btnPrimary}>
                  {editLoading ? "Updating..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrCodeModal client={selectedClientQr} onClose={() => setSelectedClientQr(null)} />
    </div>
  );
}

const cardStyle = { background: "#fff", padding: "20px", borderRadius: "12px", border: "1px solid #e5e0d5", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" };
const modalLabelStyle = { display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" };
const inputStyle = { padding: "10px", border: "1px solid #d1ccc0", borderRadius: "8px", fontSize: "14px", color: "#1f2937" };
const btnPrimary = { padding: "10px 16px", background: "#c59b27", color: "#181a1d", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "700" };
const btnCancel = { padding: "10px 16px", background: "#efece4", color: "#374151", border: "1px solid #d1ccc0", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const tabActive = { padding: "8px 16px", background: "#1f2226", color: "#e5c158", border: "1px solid #c59b27", borderRadius: "8px", cursor: "pointer", fontWeight: "700" };
const tabInactive = { padding: "8px 16px", background: "#efece4", color: "#374151", border: "1px solid #e2ddd2", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnSmallBlue = { padding: "5px 10px", background: "#1f2226", color: "#e5c158", border: "1px solid #c59b27", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnSmallAmber = { padding: "5px 10px", background: "#c59b27", color: "#181a1d", border: "1px solid #a8821c", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnSmallRed = { padding: "5px 10px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnSmallGreen = { padding: "5px 10px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px", verticalAlign: "middle" };