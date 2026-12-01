import React, { useEffect, useRef, useState } from "react";

const PLAN_PRICES = {
  Weekly: 300,
  Monthly: 1000,
  Yearly: 10000,
};

export default function AdminPayments() {
  const [clients, setClients] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({ client_id: "", membership_id: "", amount: "", cash_received: false });
  const [editingPayment, setEditingPayment] = useState(null);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const formCardRef = useRef(null);

  const loadData = async () => {
    try {
      const [cRes, mRes, pRes] = await Promise.all([
        fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/clients"),
        fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/memberships"),
        fetch("[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/payments"),
      ]);
      const cData = await cRes.json();
      const mData = await mRes.json();
      const pData = await pRes.json();

      if (cRes.ok) setClients(Array.isArray(cData) ? cData : cData.data || []);
      if (mRes.ok) setMemberships(Array.isArray(mData) ? mData : mData.data || []);
      if (pRes.ok) setPayments(Array.isArray(pData) ? pData : pData.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const clientMemberships = memberships.filter((m) => String(m.client_id) === String(form.client_id));

  // Lahat ng client na may membership record (Active man o Expired)
  const enrolledClientIds = new Set(memberships.map((m) => String(m.client_id)));
  const enrolledClients = clients.filter((c) => enrolledClientIds.has(String(c.client_id)));

  // Lahat ng membership_id na may 'Paid' status na (hindi kasama ang kasalukuyang ini-edit)
  const paidMembershipIds = new Set(
    payments
      .filter((p) => p.payment_status === "Paid" && p.membership_id && p.payment_id !== editingPayment?.payment_id)
      .map((p) => String(p.membership_id))
  );

  // Check kung may unpaid plan pa ang napiling client
  const hasUnpaidPlan = clientMemberships.some(
    (m) => !paidMembershipIds.has(String(m.membership_id))
  );

  const handleClientChange = (clientId) => {
    const clientPlans = memberships.filter((m) => String(m.client_id) === String(clientId));
    const unpaidPlan = clientPlans.find((m) => !paidMembershipIds.has(String(m.membership_id)));

    if (unpaidPlan) {
      const suggestedAmount = PLAN_PRICES[unpaidPlan.membership_type] || "";
      setForm({
        ...form,
        client_id: clientId,
        membership_id: String(unpaidPlan.membership_id),
        amount: suggestedAmount ? String(suggestedAmount) : "",
      });
    } else {
      setForm({ ...form, client_id: clientId, membership_id: "", amount: "" });
    }
  };

  const handleMembershipChange = (membershipId) => {
    const selectedPlan = clientMemberships.find((m) => String(m.membership_id) === String(membershipId));
    const suggestedAmount = selectedPlan ? PLAN_PRICES[selectedPlan.membership_type] || form.amount : form.amount;
    setForm({
      ...form,
      membership_id: membershipId,
      amount: suggestedAmount ? String(suggestedAmount) : "",
    });
  };

  const handleAmountChange = (val) => {
    const cleaned = val.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    const formatted = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
    setForm({ ...form, amount: formatted });
  };

  const handleEditPayment = (p) => {
    setMessage({ type: "", text: "" });
    setEditingPayment(p);
    setForm({
      client_id: String(p.client_id || ""),
      membership_id: p.membership_id ? String(p.membership_id) : "",
      amount: String(p.amount ?? ""),
      cash_received: p.payment_status === "Paid",
    });

    if (formCardRef.current) {
      formCardRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const cancelEdit = () => {
    setEditingPayment(null);
    setForm({ client_id: "", membership_id: "", amount: "", cash_received: false });
  };

  const handleRecord = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (!form.membership_id) {
      setMessage({ type: "error", text: "Please select an unpaid membership plan for this client." });
      return;
    }

    const numericAmount = parseFloat(form.amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setMessage({ type: "error", text: "Please enter a valid payment amount greater than 0." });
      return;
    }

    try {
      const isEditing = !!editingPayment;
      const url = isEditing
        ? `[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/payments/${editingPayment.payment_id}`
        : "[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/payments";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: Number(form.client_id),
          membership_id: Number(form.membership_id),
          amount: numericAmount,
          cash_received: form.cash_received,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      const clientObj = clients.find((c) => String(c.client_id) === String(form.client_id));
      const planObj = clientMemberships.find((m) => String(m.membership_id) === String(form.membership_id));
      const txnId =
        data?.data?.transaction_id ||
        data?.transaction_id ||
        editingPayment?.transaction_id ||
        "TXN-NEW";

      setMessage({ type: "success", text: `${data.message || "Payment saved."} (${txnId})` });

      if (!isEditing) {
        setSelectedReceipt({
          transaction_id: txnId,
          full_name: clientObj?.full_name || "Client",
          membership_type: planObj?.membership_type || "Membership Plan",
          amount: numericAmount,
          payment_status: form.cash_received ? "Paid" : "Pending",
          payment_date: new Date().toISOString(),
        });
      }

      setEditingPayment(null);
      setForm({ client_id: "", membership_id: "", amount: "", cash_received: false });
      loadData();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  const handleConfirmPaid = async (paymentId) => {
    try {
      const res = await fetch(`[https://bagong-backend-link.trycloudflare.com](https://bagong-backend-link.trycloudflare.com)/admin/payments/${paymentId}/confirm`, { method: "PATCH" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      if (editingPayment?.payment_id === paymentId) {
        cancelEdit();
      }
      setMessage({ type: "success", text: data.message });
      loadData();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  const handlePrintReceipt = (receipt) => {
    const win = window.open("", "_blank");
    win.document.write(`
      <html>
        <head><title>Receipt - ${receipt.transaction_id}</title></head>
        <body style="font-family:monospace;padding:30px;max-width:340px;margin:auto;border:1px dashed #333;">
          <h2 style="text-align:center;margin-bottom:4px;">BALAYAN FITNESS STUDIO</h2>
          <p style="text-align:center;margin-top:0;font-size:12px;">Official Cash Receipt</p>
          <hr/>
          <p><strong>Receipt No:</strong> ${receipt.transaction_id}</p>
          <p><strong>Date:</strong> ${new Date(receipt.payment_date).toLocaleString()}</p>
          <p><strong>Client:</strong> ${receipt.full_name}</p>
          <p><strong>Plan:</strong> ${receipt.membership_type || "Membership Plan"}</p>
          <p><strong>Status:</strong> ${receipt.payment_status}</p>
          <hr/>
          <h3 style="text-align:right;">TOTAL: PHP ${Number(receipt.amount).toFixed(2)}</h3>
          <hr/>
          <p style="text-align:center;font-size:12px;">Thank you for training with us!</p>
        </body>
      </html>
    `);
    win.document.close();
    win.print();
  };

  const filteredPayments = payments.filter((p) => {
    const statusStr = String(p.payment_status || "");
    if (statusFilter && statusStr.toLowerCase() !== statusFilter.toLowerCase()) {
      return false;
    }

    const q = search.trim().toLowerCase();
    if (!q) return true;

    const dateObj = p.payment_date ? new Date(p.payment_date) : null;
    const formattedDate = dateObj && !isNaN(dateObj) ? dateObj.toLocaleDateString() : "";
    const isoDate = p.payment_date ? String(p.payment_date).slice(0, 10) : "";
    const numAmt = Number(p.amount || 0);

    const searchableText = [
      p.transaction_id,
      p.full_name,
      p.client_name,
      p.membership_type || "",
      String(p.amount ?? ""),
      numAmt.toFixed(2),
      `₱${numAmt.toFixed(2)}`,
      statusStr,
      formattedDate,
      isoDate,
    ]
      .filter((v) => v !== null && v !== undefined)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(q);
  });

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: "24px" }}>Cash Payment Management</h1>

      {message.text && (
        <div style={{
          padding: "12px", borderRadius: "8px", marginBottom: "16px",
          background: message.type === "success" ? "#dcfce7" : "#fee2e2",
          color: message.type === "success" ? "#166534" : "#991b1b"
        }}>
          {message.text}
        </div>
      )}

      {/* Record / Edit Payment Form */}
      <div
        ref={formCardRef}
        style={{
          ...cardStyle,
          border: editingPayment ? "2px solid #2563eb" : "1px solid transparent",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          {editingPayment
            ? `Edit Payment (${editingPayment.transaction_id})`
            : "Record Cash Payment"}
        </h3>
        <form onSubmit={handleRecord} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", alignItems: "end" }}>
          <div>
            <label style={labelStyle}>Client</label>
            <select
              style={{ ...inputStyle, width: "100%" }}
              value={String(form.client_id)}
              onChange={(e) => handleClientChange(e.target.value)}
              required
            >
              <option value="">
                {enrolledClients.length === 0
                  ? "-- No clients with membership yet --"
                  : "-- Select Client --"}
              </option>
              {enrolledClients.map((c) => (
                <option key={c.client_id} value={String(c.client_id)}>
                  {c.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Linked Membership Plan</label>
            <select
              style={{ ...inputStyle, width: "100%" }}
              value={String(form.membership_id)}
              onChange={(e) => handleMembershipChange(e.target.value)}
              disabled={!form.client_id || !hasUnpaidPlan}
              required
            >
              <option value="">
                {!form.client_id
                  ? "-- Select a client first --"
                  : !hasUnpaidPlan
                  ? "-- All plans already paid --"
                  : "-- Select Membership Plan --"}
              </option>
              {clientMemberships.map((m) => {
                const isAlreadyPaid = paidMembershipIds.has(String(m.membership_id));
                return (
                  <option
                    key={m.membership_id}
                    value={String(m.membership_id)}
                    disabled={isAlreadyPaid}
                  >
                    {m.membership_type} ({m.status} • Exp: {String(m.expiration_date).slice(0, 10)})
                    {isAlreadyPaid ? " — ALREADY PAID" : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Amount (PHP)</label>
            <input
              style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
              type="text"
              inputMode="decimal"
              placeholder="e.g. 1000"
              value={form.amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              disabled={Boolean(form.client_id && !hasUnpaidPlan)}
              required
            />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", paddingBottom: "10px" }}>
            <input
              type="checkbox"
              checked={form.cash_received}
              onChange={(e) => setForm({ ...form, cash_received: e.target.checked })}
              disabled={Boolean(form.client_id && !hasUnpaidPlan)}
            />
            Cash Received (Paid)
          </label>

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="submit"
              style={{
                ...btnPrimary,
                opacity: form.client_id && !hasUnpaidPlan ? 0.5 : 1,
                cursor: form.client_id && !hasUnpaidPlan ? "not-allowed" : "pointer",
              }}
              disabled={Boolean(form.client_id && !hasUnpaidPlan)}
            >
              {editingPayment ? "Update Payment" : "Record Payment"}
            </button>
            {editingPayment && (
              <button type="button" onClick={cancelEdit} style={btnCancel}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
      
      {/* Payment History Table */}
      <div style={{ ...cardStyle, marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px", flexWrap: "wrap" }}>
          <div>
            <h3 style={{ margin: 0 }}>Payment History</h3>
            <small style={{ color: "#6b7280" }}>
              Showing {filteredPayments.length} of {payments.length} records
            </small>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="text"
              style={{ ...inputStyle, width: "260px", background: "#fff", color: "#111827" }}
              placeholder="Search ID, client, plan, amount, status..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                style={{ padding: "10px 12px", background: "#e5e7eb", color: "#111827", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "13px" }}
              >
                Clear
              </button>
            )}
            <select
              style={inputStyle}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Status</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                <th style={thTd}>Transaction ID</th>
                <th style={thTd}>Client</th>
                <th style={thTd}>Plan</th>
                <th style={thTd}>Amount</th>
                <th style={thTd}>Status</th>
                <th style={thTd}>Date</th>
                <th style={thTd}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p) => (
                <tr
                  key={p.payment_id}
                  style={{
                    borderTop: "1px solid #e5e7eb",
                    background: editingPayment?.payment_id === p.payment_id ? "#eff6ff" : "transparent",
                  }}
                >
                  <td style={thTd}><code>{p.transaction_id}</code></td>
                  <td style={thTd}>{p.full_name || p.client_name}</td>
                  <td style={thTd}>{p.membership_type || "Unlinked"}</td>
                  <td style={thTd}>₱{Number(p.amount).toFixed(2)}</td>
                  <td style={thTd}>
                    <span style={{
                      padding: "4px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: "600",
                      background: p.payment_status === "Paid" ? "#dcfce7" : "#fef3c7",
                      color: p.payment_status === "Paid" ? "#166534" : "#92400e"
                    }}>
                      {p.payment_status}
                    </span>
                  </td>
                  <td style={thTd}>{new Date(p.payment_date).toLocaleDateString()}</td>
                  <td style={thTd}>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <button type="button" onClick={() => setSelectedReceipt(p)} style={btnSmallBlue}>Receipt</button>
                      <button type="button" onClick={() => handleEditPayment(p)} style={btnSmallAmber}>Edit</button>
                      {p.payment_status === "Pending" && (
                        <button type="button" onClick={() => handleConfirmPaid(p.payment_id)} style={btnSmallGreen}>Confirm Paid</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredPayments.length === 0 && (
                <tr><td colSpan="7" style={{ ...thTd, textAlign: "center", color: "#6b7280" }}>No payment records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Receipt Modal */}
      {selectedReceipt && (
        <div
          onClick={() => setSelectedReceipt(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              padding: "24px",
              borderRadius: "12px",
              width: "360px",
              fontFamily: "monospace",
              boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
              color: "#111827",
            }}
          >
            <div style={{ textAlign: "center", borderBottom: "1px dashed #9ca3af", paddingBottom: "12px", marginBottom: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "16px" }}>BALAYAN FITNESS STUDIO</h3>
              <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#4b5563" }}>OFFICIAL CASH RECEIPT</p>
            </div>

            <div style={{ fontSize: "13px", lineHeight: "1.8" }}>
              <div><strong>Receipt No:</strong> {selectedReceipt.transaction_id}</div>
              <div><strong>Date:</strong> {new Date(selectedReceipt.payment_date).toLocaleString()}</div>
              <div><strong>Client:</strong> {selectedReceipt.full_name || selectedReceipt.client_name}</div>
              <div><strong>Plan:</strong> {selectedReceipt.membership_type || "Unlinked"}</div>
              <div><strong>Status:</strong> {selectedReceipt.payment_status}</div>
            </div>

            <div style={{ borderTop: "1px dashed #9ca3af", borderBottom: "1px dashed #9ca3af", padding: "10px 0", margin: "12px 0", display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "bold" }}>
              <span>TOTAL PAID:</span>
              <span>₱{Number(selectedReceipt.amount).toFixed(2)}</span>
            </div>

            <p style={{ textAlign: "center", fontSize: "11px", color: "#6b7280", margin: "8px 0 16px" }}>
              Thank you for training with Balayan Fitness Studio!
            </p>

            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button type="button" onClick={() => handlePrintReceipt(selectedReceipt)} style={btnPrimary}>
                Print Receipt
              </button>
              <button type="button" onClick={() => setSelectedReceipt(null)} style={btnCancel}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const cardStyle = { background: "#fff", padding: "20px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" };
const labelStyle = { display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" };
const inputStyle = { padding: "10px", border: "1px solid #d1d5db", borderRadius: "8px", fontSize: "14px" };
const btnPrimary = { padding: "10px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnCancel = { padding: "10px 16px", background: "#e5e7eb", color: "#111827", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnSmallBlue = { padding: "5px 10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" };
const btnSmallAmber = { padding: "5px 10px", background: "#d97706", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" };
const btnSmallGreen = { padding: "5px 10px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px" };