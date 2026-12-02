import React, { useEffect, useRef, useState } from "react";
import SearchableClientSelect from "../components/SearchableClientSelect";

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addOneDay = (dateStr) => {
  if (!dateStr) return getTodayString();
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const formCardRef = useRef(null);

  const computedExpiration = computeExpirationDate(form.start_date, form.membership_type);

  // Check if selected client already has an Active or overlapping membership
  const overlappingMembership = form.client_id
    ? memberships.find((m) => {
        if (editingId && String(m.membership_id) === String(editingId)) return false;
        if (String(m.client_id) !== String(form.client_id)) return false;

        const mStart = String(m.start_date || "").slice(0, 10);
        const mExp = String(m.expiration_date || "").slice(0, 10);
        const isActiveAndBlocking = m.status === "Active" && form.start_date <= mExp;
        const isDateOverlap = mStart <= computedExpiration && mExp >= form.start_date;

        return isActiveAndBlocking || isDateOverlap;
      })
    : null;

  const activeClientPlan = form.client_id
    ? memberships.find(
        (m) =>
          String(m.client_id) === String(form.client_id) &&
          m.status === "Active" &&
          (!editingId || String(m.membership_id) !== String(editingId))
      )
    : null;

  const loadData = async () => {
    try {
      const [clientsRes, memRes] = await Promise.all([
        fetch("http://localhost:3000/admin/clients"),
        fetch("http://localhost:3000/admin/memberships"),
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

  const handleClientSelect = (clientId) => {
    const existingActive = memberships
      .filter((m) => String(m.client_id) === String(clientId) && m.status === "Active")
      .sort((a, b) => String(b.expiration_date).localeCompare(String(a.expiration_date)))[0];

    const suggestedStart = existingActive
      ? addOneDay(String(existingActive.expiration_date).slice(0, 10))
      : getTodayString();

    setForm({
      ...form,
      client_id: clientId,
      start_date: suggestedStart,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setMessage({ type: "", text: "" });

    if (!editingId && !form.client_id) {
      setMessage({ type: "error", text: "Please select a client first." });
      return;
    }

    if (overlappingMembership) {
      const expStr = String(overlappingMembership.expiration_date).slice(0, 10);
      setMessage({
        type: "error",
        text: `Overlapping membership blocked: ${overlappingMembership.full_name} already has an ${overlappingMembership.status} ${overlappingMembership.membership_type} plan until ${expStr}. Set start date after ${expStr} for advance renewal.`,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const url = editingId
        ? `http://localhost:3000/admin/memberships/${editingId}`
        : "http://localhost:3000/admin/memberships";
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
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (m) => {
    if (m.account_status === "Inactive") {
      setMessage({
        type: "error",
        text: `Cannot edit membership because ${m.full_name}'s account is inactive.`,
      });
      return;
    }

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

  const filteredMemberships = memberships
    .filter((m) => {
      if (statusFilter && String(m.status || "").toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;

      const startStr = m.start_date ? String(m.start_date).slice(0, 10) : "";
      const expStr = m.expiration_date ? String(m.expiration_date).slice(0, 10) : "";

      const searchableText = [
        m.full_name,
        m.account_status,
        m.membership_type,
        startStr,
        expStr,
        m.status,
      ]
        .filter((v) => v !== null && v !== undefined)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(q);
    })
    .sort((a, b) => {
      const aInactive = a.account_status === "Inactive" ? 1 : 0;
      const bInactive = b.account_status === "Inactive" ? 1 : 0;
      return aInactive - bInactive;
    });

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: "24px", color: "#1f2226" }}>Membership Management</h1>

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
          border: editingId ? "2px solid #c59b27" : "1px solid #e5e0d5",
        }}
      >
        <h3 style={{ marginTop: 0, color: "#1f2226" }}>
          {editingId
            ? `Update Membership #${editingId}${editingClientName ? ` — ${editingClientName}` : ""}`
            : "Assign New Membership"}
        </h3>
        <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", alignItems: "end" }}>
          <div>
            <label style={labelStyle}>Client</label>
            <SearchableClientSelect
              clients={clients}
              value={form.client_id}
              onChange={(clientId) => handleClientSelect(clientId)}
              disabled={!!editingId || isSubmitting}
              placeholder={editingId && editingClientName ? editingClientName : "-- Select Client --"}
              showQr={true}
            />
          </div>

          <div>
            <label style={labelStyle}>Plan Type</label>
            <select
              style={{ ...inputStyle, width: "100%" }}
              value={form.membership_type}
              onChange={(e) => setForm({ ...form, membership_type: e.target.value })}
              disabled={isSubmitting}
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
              disabled={isSubmitting}
              required
            />
          </div>

          <div style={{ background: "#faf8f3", padding: "9px 12px", borderRadius: "8px", border: "1px solid #e2d8be" }}>
            <span style={{ display: "block", fontSize: "11px", color: "#9a7416", fontWeight: "600" }}>
              Auto Expiration Date
            </span>
            <strong style={{ fontSize: "14px", color: "#1f2226" }}>
              {computedExpiration || "-"}
            </strong>
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="submit"
              disabled={isSubmitting || Boolean(overlappingMembership)}
              style={{
                ...btnPrimary,
                opacity: isSubmitting || overlappingMembership ? 0.5 : 1,
                cursor: isSubmitting || overlappingMembership ? "not-allowed" : "pointer",
              }}
            >
              {isSubmitting ? "Saving..." : editingId ? "Update" : "Assign"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                disabled={isSubmitting}
                style={btnCancel}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {overlappingMembership && (
          <div
            style={{
              marginTop: "12px",
              padding: "10px 12px",
              borderRadius: "8px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              fontSize: "13px",
            }}
          >
            <strong>Duplicate / Overlapping Plan Blocked:</strong> {overlappingMembership.full_name} already has an{" "}
            <strong>{overlappingMembership.status} {overlappingMembership.membership_type}</strong> membership (
            {String(overlappingMembership.start_date).slice(0, 10)} to{" "}
            {String(overlappingMembership.expiration_date).slice(0, 10)}). Set the start date after{" "}
            <strong>{String(overlappingMembership.expiration_date).slice(0, 10)}</strong> if this is an advance renewal.
          </div>
        )}

        {!overlappingMembership && activeClientPlan && !editingId && (
          <div
            style={{
              marginTop: "12px",
              padding: "10px 12px",
              borderRadius: "8px",
              background: "#fefce8",
              border: "1px solid #fde047",
              color: "#854d0e",
              fontSize: "13px",
            }}
          >
            <strong>Advance Renewal Mode:</strong> {activeClientPlan.full_name} has an active{" "}
            {activeClientPlan.membership_type} plan ending on{" "}
            <strong>{String(activeClientPlan.expiration_date).slice(0, 10)}</strong>. Start date was automatically set to the next day to avoid overlap.
          </div>
        )}
      </div>

      <div style={{ ...cardStyle, marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px", flexWrap: "wrap" }}>
          <div>
            <h3 style={{ margin: 0, color: "#1f2226" }}>Membership Records</h3>
            <small style={{ color: "#6b7280" }}>
              Showing {filteredMemberships.length} of {memberships.length} records
            </small>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            <form onSubmit={handleSearchSubmit} style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="text"
                style={{ ...inputStyle, width: "240px", background: "#fff", color: "#1f2937" }}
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
              <tr style={{ background: "#faf8f3", textAlign: "left", borderBottom: "2px solid #e2d8be" }}>
                <th style={{ ...thTd, color: "#9a7416" }}>Client</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Plan Type</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Start Date</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Expiration Date</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Status</th>
                <th style={{ ...thTd, color: "#9a7416" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredMemberships.map((m) => {
                const isAccountInactive = m.account_status === "Inactive";
                return (
                  <tr
                    key={m.membership_id}
                    style={{
                      borderTop: "1px solid #efece4",
                      background: isAccountInactive
                        ? "#f9fafb"
                        : editingId === m.membership_id
                        ? "#fcfaf3"
                        : "transparent",
                      opacity: isAccountInactive ? 0.62 : 1,
                    }}
                  >
                    <td style={thTd}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span style={{ fontWeight: isAccountInactive ? "400" : "500" }}>
                          {m.full_name}
                        </span>
                        {isAccountInactive && (
                          <span
                            style={{
                              padding: "2px 8px",
                              borderRadius: "999px",
                              fontSize: "11px",
                              fontWeight: "600",
                              background: "#fee2e2",
                              color: "#991b1b",
                            }}
                          >
                            Inactive
                          </span>
                        )}
                      </div>
                    </td>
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
                      {isAccountInactive ? (
                        <button
                          type="button"
                          disabled
                          title="Account is inactive"
                          style={btnDisabled}
                        >
                          Locked
                        </button>
                      ) : (
                        <button type="button" onClick={() => handleEdit(m)} style={btnSmallBlue}>
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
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

const cardStyle = { background: "#fff", padding: "20px", borderRadius: "12px", border: "1px solid #e5e0d5", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" };
const labelStyle = { display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" };
const inputStyle = { padding: "10px", border: "1px solid #d1ccc0", borderRadius: "8px", fontSize: "14px", color: "#1f2937" };
const btnPrimary = { padding: "10px 16px", background: "#c59b27", color: "#181a1d", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "700" };
const btnCancel = { padding: "10px 14px", background: "#efece4", color: "#374151", border: "1px solid #e2ddd2", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnSmallBlue = { padding: "5px 10px", background: "#1f2226", color: "#e5c158", border: "1px solid #c59b27", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnDisabled = { padding: "5px 10px", background: "#e5e7eb", color: "#6b7280", border: "1px solid #d1d5db", borderRadius: "6px", cursor: "not-allowed", fontSize: "12px", fontWeight: "600" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px" };