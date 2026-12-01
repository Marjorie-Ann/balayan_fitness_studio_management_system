import React, { useEffect, useRef, useState } from "react";

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const computeExpirationDate = (startDateStr, planType) => {
  if (!startDateStr) return "";
  const [year, month, day] = startDateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  if (planType === "Weekly") {
    date.setDate(date.getDate() + 7);
  } else if (planType === "Monthly") {
    date.setMonth(date.getMonth() + 1);
  } else if (planType === "Yearly") {
    date.setFullYear(date.getFullYear() + 1);
  }

  const expYear = date.getFullYear();
  const expMonth = String(date.getMonth() + 1).padStart(2, "0");
  const expDay = String(date.getDate()).padStart(2, "0");
  return `${expYear}-${expMonth}-${expDay}`;
};

export default function AdminMemberships() {
  const [clients, setClients] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    client_id: "",
    membership_type: "Monthly",
    start_date: getTodayString(),
  });
  const [editingId, setEditingId] = useState(null);
  const [editingClientName, setEditingClientName] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const formCardRef = useRef(null);

  const computedExpiration = computeExpirationDate(form.start_date, form.membership_type);

  const loadData = async () => {
    try {
      const [clientsRes, memRes] = await Promise.all([
        fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/clients"),
        fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/memberships"),
      ]);
      const clientsData = await clientsRes.json();
      const memData = await memRes.json();
      if (clientsRes.ok) setClients(clientsData.data || []);
      if (memRes.ok) setMemberships(memData.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });
    try {
      const url = editingId
        ? `[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/memberships/${editingId}`
        : "[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/memberships";
      const method = editingId ? "PUT" : "POST";

      const payload = {
        client_id: form.client_id,
        membership_type: form.membership_type,
        start_date: form.start_date,
        expiration_date: computedExpiration,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save membership.");

      setMessage({ type: "success", text: data.message });
      setForm({ client_id: "", membership_type: "Monthly", start_date: getTodayString() });
      setEditingId(null);
      setEditingClientName("");
      loadData();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  const handleEdit = (m) => {
    setMessage({ type: "", text: "" });
    const normalizedType = ["Weekly", "Monthly", "Yearly"].includes(m.membership_type)
      ? m.membership_type
      : "Monthly";

    const matchedClient =
      clients.find((c) => String(c.client_id) === String(m.client_id)) ||
      clients.find((c) => c.full_name === m.full_name);

    setEditingId(m.membership_id);
    setEditingClientName(m.full_name || "");
    setForm({
      client_id: matchedClient ? String(matchedClient.client_id) : String(m.client_id || ""),
      membership_type: normalizedType,
      start_date: String(m.start_date).slice(0, 10),
    });

    if (formCardRef.current) {
      formCardRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingClientName("");
    setForm({ client_id: "", membership_type: "Monthly", start_date: getTodayString() });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchQuery(searchInput);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearchQuery("");
  };

  const filteredMemberships = memberships.filter((m) => {
    if (statusFilter && String(m.status || "").toLowerCase() !== statusFilter.toLowerCase()) {
      return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    const startStr = m.start_date ? String(m.start_date).slice(0, 10) : "";
    const expStr = m.expiration_date ? String(m.expiration_date).slice(0, 10) : "";

    const searchableText = [
      m.full_name,
      m.membership_type,
      startStr,
      expStr,
      m.status,
    ]
      .filter((v) => v !== null && v !== undefined)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(q);
  });

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: "24px" }}>Membership Management</h1>

      {message.text && (
        <div style={{
          padding: "12px", borderRadius: "8px", marginBottom: "16px",
          background: message.type === "success" ? "#dcfce7" : "#fee2e2",
          color: message.type === "success" ? "#166534" : "#991b1b"
        }}>
          {message.text}
        </div>
      )}

      <div
        ref={formCardRef}
        style={{
          ...cardStyle,
          border: editingId ? "2px solid #2563eb" : "1px solid transparent",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          {editingId
            ? `Update Membership #${editingId}${editingClientName ? ` — ${editingClientName}` : ""}`
            : "Assign New Membership"}
        </h3>
        <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", alignItems: "end" }}>
          <div>
            <label style={labelStyle}>Client</label>
            <select
              style={{ ...inputStyle, width: "100%" }}
              value={form.client_id}
              onChange={(e) => setForm({ ...form, client_id: e.target.value })}
              disabled={!!editingId}
              required={!editingId}
            >
              <option value="">{editingId && editingClientName ? editingClientName : "-- Select Client --"}</option>
              {clients.map((c) => (
                <option key={c.client_id} value={String(c.client_id)}>{c.full_name} ({c.qr_code})</option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Plan Type</label>
            <select
              style={{ ...inputStyle, width: "100%" }}
              value={form.membership_type}
              onChange={(e) => setForm({ ...form, membership_type: e.target.value })}
              required
            >
              <option value="Weekly">Weekly (7 Days)</option>
              <option value="Monthly">Monthly (1 Month)</option>
              <option value="Yearly">Yearly (1 Year)</option>
            </select>
          </div>

          <div>
            <label style={labelStyle}>Start Date</label>
            <input
              style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              required
            />
          </div>

          <div style={{ background: "#f3f4f6", padding: "9px 12px", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
            <span style={{ display: "block", fontSize: "11px", color: "#6b7280", fontWeight: "600" }}>
              Auto Expiration Date
            </span>
            <strong style={{ fontSize: "14px", color: "#111827" }}>
              {computedExpiration || "-"}
            </strong>
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <button type="submit" style={btnPrimary}>{editingId ? "Update" : "Assign"}</button>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                style={btnCancel}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div style={{ ...cardStyle, marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px", flexWrap: "wrap" }}>
          <div>
            <h3 style={{ margin: 0 }}>Membership Records</h3>
            <small style={{ color: "#6b7280" }}>
              Showing {filteredMemberships.length} of {memberships.length} records
            </small>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            <form onSubmit={handleSearchSubmit} style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="text"
                style={{ ...inputStyle, width: "240px", background: "#fff", color: "#111827" }}
                placeholder="Search client, plan, date..."
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchQuery(e.target.value);
                }}
              />
              <button type="submit" style={btnPrimary}>
                Search
              </button>
              {(searchInput || searchQuery) && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  style={btnCancel}
                >
                  Clear
                </button>
              )}
            </form>

            <select
              style={inputStyle}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Status</option>
              <option value="Active">Active</option>
              <option value="Expired">Expired</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                <th style={thTd}>Client</th>
                <th style={thTd}>Plan Type</th>
                <th style={thTd}>Start Date</th>
                <th style={thTd}>Expiration Date</th>
                <th style={thTd}>Status</th>
                <th style={thTd}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredMemberships.map((m) => (
                <tr
                  key={m.membership_id}
                  style={{
                    borderTop: "1px solid #e5e7eb",
                    background: editingId === m.membership_id ? "#eff6ff" : "transparent",
                  }}
                >
                  <td style={thTd}>{m.full_name}</td>
                  <td style={thTd}>{m.membership_type}</td>
                  <td style={thTd}>{String(m.start_date).slice(0, 10)}</td>
                  <td style={thTd}>{String(m.expiration_date).slice(0, 10)}</td>
                  <td style={thTd}>
                    <span style={{
                      padding: "4px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: "600",
                      background: m.status === "Active" ? "#dcfce7" : "#fee2e2",
                      color: m.status === "Active" ? "#166534" : "#991b1b"
                    }}>
                      {m.status}
                    </span>
                  </td>
                  <td style={thTd}>
                    <button type="button" onClick={() => handleEdit(m)} style={btnSmallBlue}>Edit</button>
                  </td>
                </tr>
              ))}
              {filteredMemberships.length === 0 && (
                <tr><td colSpan="6" style={{ ...thTd, textAlign: "center", color: "#6b7280" }}>No memberships found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const cardStyle = { background: "#fff", padding: "20px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" };
const labelStyle = { display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" };
const inputStyle = { padding: "10px", border: "1px solid #d1d5db", borderRadius: "8px", fontSize: "14px" };
const btnPrimary = { padding: "10px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnCancel = { padding: "10px 14px", background: "#e5e7eb", color: "#111827", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnSmallBlue = { padding: "5px 10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px" };