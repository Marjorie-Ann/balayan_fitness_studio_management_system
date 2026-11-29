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
  const [form, setForm] = useState({ client_id: "", membership_id: "", amount: "", cash_received: false });
  const [editingPayment, setEditingPayment] = useState(null);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const formCardRef = useRef(null);

  const loadData = async () => {
    try {
      const [cRes, mRes, pRes] = await Promise.all([
        fetch("http://localhost:3000/admin/clients"),
        fetch("http://localhost:3000/admin/memberships"),
        fetch("http://localhost:3000/admin/payments"),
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

  const enrolledClientIds = new Set(memberships.map((m) => String(m.client_id)));
  const enrolledClients = clients.filter((c) => enrolledClientIds.has(String(c.client_id)));

  const paidMembershipIds = new Set(
    payments
      .filter((p) => p.payment_status === "Paid" && p.membership_id && p.payment_id !== editingPayment?.payment_id)
      .map((p) => String(p.membership_id))
  );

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
        ? `http://localhost:3000/admin/payments/${editingPayment.payment_id}`
        : "http://localhost:3000/admin/payments";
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