import React, { useEffect, useRef, useState } from "react";
import SearchableClientSelect from "../components/SearchableClientSelect";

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
  const [voidingPayment, setVoidingPayment] = useState(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidLoading, setVoidLoading] = useState(false);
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
    if (p.payment_status === "Paid" || p.payment_status === "Voided") {
      setMessage({
        type: "error",
        text: `Cannot edit a ${p.payment_status} receipt. Use Void instead if an error was made.`,
      });
      return;
    }

    if (p.account_status === "Inactive") {
      setMessage({
        type: "error",
        text: `Cannot edit payment because ${p.full_name || p.client_name}'s account is inactive.`,
      });
      return;
    }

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

  const openVoidModal = (p) => {
    setMessage({ type: "", text: "" });
    setVoidingPayment(p);
    setVoidReason("");
  };

  const handleVoidPayment = async (e) => {
    e.preventDefault();
    if (!voidingPayment) return;
    setMessage({ type: "", text: "" });

    const cleanReason = voidReason.trim();
    if (cleanReason.length < 3) {
      setMessage({ type: "error", text: "Please enter a valid reason for voiding (at least 3 characters)." });
      return;
    }

    setVoidLoading(true);
    try {
      const res = await fetch(`http://localhost:3000/admin/payments/${voidingPayment.payment_id}/void`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ void_reason: cleanReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to void payment.");

      if (editingPayment?.payment_id === voidingPayment.payment_id) {
        cancelEdit();
      }
      setMessage({
        type: "success",
        text: `${data.message || "Payment receipt voided."} (${voidingPayment.transaction_id})`,
      });
      setVoidingPayment(null);
      setVoidReason("");
      loadData();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setVoidLoading(false);
    }
  };

  const handleRecord = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (!form.client_id) {
      setMessage({ type: "error", text: "Please select a client first." });
      return;
    }

    if (!form.membership_id) {
      setMessage({ type: "error", text: "Please select an unpaid membership plan for this client." });
      return;
    }

    const numericAmount = parseFloat(form.amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setMessage({ type: "error", text: "Please enter a valid payment amount greater than 0." });
      return;
    }

    if (!form.cash_received) {
      setMessage({ type: "error", text: "Please check 'Cash Received (Paid)' before recording the payment." });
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

  const handleConfirmPaid = async (paymentId) => {
    setMessage({ type: "", text: "" });
    try {
      const res = await fetch(`http://localhost:3000/admin/payments/${paymentId}/confirm`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to confirm payment.");
      if (editingPayment?.payment_id === paymentId) {
        cancelEdit();
      }
      setMessage({ type: "success", text: data.message || "Payment confirmed as Paid." });
      loadData();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  const handlePrintReceipt = (receipt) => {
    const isVoided = receipt.payment_status === "Voided";
    const win = window.open("", "_blank");
    win.document.write(`
      <html>
        <head><title>Receipt - ${receipt.transaction_id}</title></head>
        <body style="font-family:monospace;padding:30px;max-width:340px;margin:auto;border:1px dashed #333;">
          <h2 style="text-align:center;margin-bottom:4px;">BALAYAN FITNESS STUDIO</h2>
          <p style="text-align:center;margin-top:0;font-size:12px;">Official Cash Receipt</p>
          ${isVoided ? `<p style="text-align:center;color:#b91c1c;font-weight:bold;border:1px solid #b91c1c;padding:4px;">*** VOIDED RECEIPT ***</p>` : ""}
          <hr/>
          <p><strong>Receipt No:</strong> ${receipt.transaction_id}</p>
          <p><strong>Date:</strong> ${new Date(receipt.payment_date).toLocaleString()}</p>
          <p><strong>Client:</strong> ${receipt.full_name}</p>
          <p><strong>Plan:</strong> ${receipt.membership_type || "Membership Plan"}</p>
          <p><strong>Status:</strong> ${receipt.payment_status}</p>
          ${isVoided && receipt.void_reason ? `<p><strong>Void Reason:</strong> ${receipt.void_reason}</p>` : ""}
          <hr/>
          <h3 style="text-align:right;${isVoided ? "text-decoration:line-through;color:#6b7280;" : ""}">TOTAL: PHP ${Number(receipt.amount).toFixed(2)}</h3>
          <hr/>
          <p style="text-align:center;font-size:12px;">Thank you for training with us!</p>
        </body>
      </html>
    `);
    win.document.close();
    win.print();
  };

  const filteredPayments = payments
    .filter((p) => {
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
        p.account_status,
        p.membership_type || "",
        String(p.amount ?? ""),
        numAmt.toFixed(2),
        `₱${numAmt.toFixed(2)}`,
        statusStr,
        p.void_reason || "",
        formattedDate,
        isoDate,
      ]
        .filter((v) => v !== null && v !== undefined)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(q);
    })
    .sort((a, b) => {
      const aInactive = String(a.account_status || "").trim().toLowerCase() === "inactive" ? 1 : 0;
      const bInactive = String(b.account_status || "").trim().toLowerCase() === "inactive" ? 1 : 0;
      return aInactive - bInactive;
    });

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: "24px", color: "#18181b" }}>Cash Payment Management</h1>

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
          border: editingPayment ? "2px solid #b48817" : "1px solid #e4e0d5",
        }}
      >
        <h3 style={{ marginTop: 0, color: "#18181b" }}>
          {editingPayment
            ? `Edit Payment (${editingPayment.transaction_id})`
            : "Record Cash Payment"}
        </h3>
        <form onSubmit={handleRecord} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", alignItems: "end" }}>
          <div>
            <label style={labelStyle}>Client</label>
            <SearchableClientSelect
              clients={enrolledClients}
              value={String(form.client_id)}
              onChange={(clientId) => handleClientChange(clientId)}
              placeholder={
                enrolledClients.length === 0
                  ? "-- No clients with membership yet --"
                  : "-- Select Client --"
              }
              showQr={true}
            />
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

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", paddingBottom: "10px", color: "#27272a" }}>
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
                opacity: (form.client_id && !hasUnpaidPlan) || !form.cash_received ? 0.5 : 1,
                cursor: (form.client_id && !hasUnpaidPlan) || !form.cash_received ? "not-allowed" : "pointer",
              }}
              disabled={Boolean((form.client_id && !hasUnpaidPlan) || !form.cash_received)}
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
            <h3 style={{ margin: 0, color: "#18181b" }}>Payment History</h3>
            <small style={{ color: "#52525b" }}>
              Showing {filteredPayments.length} of {payments.length} records
            </small>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="text"
              style={{ ...inputStyle, width: "260px", background: "#fff", color: "#18181b" }}
              placeholder="Search payments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                style={{ padding: "10px 12px", background: "#ece8de", color: "#27272a", border: "1px solid #d8d2c5", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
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
              <option value="Voided">Voided</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "#f7f5ef", textAlign: "left", borderBottom: "2px solid #dfd7c2" }}>
                <th style={{ ...thTd, color: "#785706" }}>Transaction ID</th>
                <th style={{ ...thTd, color: "#785706" }}>Client</th>
                <th style={{ ...thTd, color: "#785706" }}>Plan</th>
                <th style={{ ...thTd, color: "#785706" }}>Amount</th>
                <th style={{ ...thTd, color: "#785706" }}>Status</th>
                <th style={{ ...thTd, color: "#785706" }}>Date</th>
                <th style={{ ...thTd, color: "#785706" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p) => {
                const isAccountInactive = String(p.account_status || "").trim().toLowerCase() === "inactive";
                const isVoided = p.payment_status === "Voided";
                const isPaid = p.payment_status === "Paid";
                return (
                  <tr
                    key={p.payment_id}
                    style={{
                      borderTop: "1px solid #ece8de",
                      color: "#27272a",
                      background: isAccountInactive
                        ? "#f9fafb"
                        : isVoided
                        ? "#fef2f2"
                        : editingPayment?.payment_id === p.payment_id
                        ? "#fbf9f3"
                        : "transparent",
                      opacity: isAccountInactive || isVoided ? 0.72 : 1,
                    }}
                  >
                    <td style={thTd}><code style={{ color: "#3f3f46", background: "#f4f3ef", padding: "2px 6px", borderRadius: "4px" }}>{p.transaction_id}</code></td>
                    <td style={thTd}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <strong style={{ color: "#18181b", fontWeight: isAccountInactive ? "500" : "700" }}>
                          {p.full_name || p.client_name}
                        </strong>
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
                    <td style={thTd}>{p.membership_type || "Unlinked"}</td>
                    <td style={{ ...thTd, textDecoration: isVoided ? "line-through" : "none" }}>
                      ₱{Number(p.amount).toFixed(2)}
                    </td>
                    <td style={thTd}>
                      <span style={{
                        padding: "4px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: "600",
                        background: isVoided ? "#fee2e2" : isPaid ? "#dcfce7" : "#fef3c7",
                        color: isVoided ? "#991b1b" : isPaid ? "#166534" : "#92400e"
                      }}>
                        {p.payment_status}
                      </span>
                      {isVoided && p.void_reason && (
                        <div style={{ fontSize: "11px", color: "#991b1b", marginTop: "4px", maxWidth: "180px" }}>
                          Reason: {p.void_reason}
                        </div>
                      )}
                    </td>
                    <td style={thTd}>{new Date(p.payment_date).toLocaleDateString()}</td>
                    <td style={thTd}>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button type="button" onClick={() => setSelectedReceipt(p)} style={btnSmallDark}>Receipt</button>
                        {isAccountInactive ? (
                          <button
                            type="button"
                            disabled
                            title="Account is inactive"
                            style={btnDisabled}
                          >
                            Locked
                          </button>
                        ) : isVoided ? (
                          <button
                            type="button"
                            disabled
                            title="Receipt has been voided"
                            style={btnDisabled}
                          >
                            Voided
                          </button>
                        ) : (
                          <>
                            {p.payment_status === "Pending" && (
                              <>
                                <button type="button" onClick={() => handleEditPayment(p)} style={btnSmallAmber}>Edit</button>
                                <button type="button" onClick={() => handleConfirmPaid(p.payment_id)} style={btnSmallGreen}>Confirm Paid</button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openVoidModal(p)}
                              style={btnSmallRed}
                              title="Void this receipt with a reason"
                            >
                              Void
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredPayments.length === 0 && (
                <tr><td colSpan="7" style={{ ...thTd, textAlign: "center", color: "#52525b" }}>No payment records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Void Payment Modal */}
      {voidingPayment && (
        <div
          onClick={() => setVoidingPayment(null)}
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
              border: "1px solid #e4e0d5",
              borderTop: "4px solid #dc2626",
              width: "100%",
              maxWidth: "420px",
              boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
              color: "#18181b",
            }}
          >
            <h3 style={{ margin: "0 0 6px", fontSize: "18px", color: "#991b1b" }}>
              Void Official Receipt
            </h3>
            <p style={{ margin: "0 0 12px", fontSize: "13px", color: "#52525b" }}>
              You are voiding <strong>{voidingPayment.transaction_id}</strong> ({voidingPayment.full_name || voidingPayment.client_name} — ₱{Number(voidingPayment.amount).toFixed(2)}). This keeps an audit trail and unlocks the membership plan for re-recording.
            </p>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "10px" }}>
              {["Wrong amount entered", "Wrong client selected", "Duplicate entry"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setVoidReason(preset)}
                  style={{
                    padding: "4px 8px",
                    fontSize: "11px",
                    borderRadius: "6px",
                    border: "1px solid #d4cfc3",
                    background: voidReason === preset ? "#fee2e2" : "#f7f5ef",
                    color: "#27272a",
                    cursor: "pointer",
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>

            <form onSubmit={handleVoidPayment} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Reason for Voiding (Required)</label>
                <input
                  style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
                  placeholder="Enter reason (e.g., Wrong amount entered)"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => setVoidingPayment(null)}
                  style={btnCancel}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voidLoading}
                  style={{ ...btnSmallRed, padding: "10px 16px", fontSize: "14px" }}
                >
                  {voidLoading ? "Voiding..." : "Confirm Void"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Receipt Modal */}
      {selectedReceipt && (
        <div
          onClick={() => setSelectedReceipt(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(24, 24, 27, 0.55)",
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
              border: "1px solid #e4e0d5",
              borderTop: selectedReceipt.payment_status === "Voided" ? "4px solid #dc2626" : "4px solid #d4a72c",
              width: "360px",
              fontFamily: "monospace",
              boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
              color: "#18181b",
            }}
          >
            <div style={{ textAlign: "center", borderBottom: "1px dashed #a1a1aa", paddingBottom: "12px", marginBottom: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "16px", color: "#18181b" }}>BALAYAN FITNESS STUDIO</h3>
              <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#52525b" }}>Official Cash Receipt</p>
              {selectedReceipt.payment_status === "Voided" && (
                <div style={{ marginTop: "6px", padding: "3px 8px", background: "#fee2e2", color: "#991b1b", fontWeight: "bold", fontSize: "12px", borderRadius: "4px" }}>
                  *** VOIDED RECEIPT ***
                </div>
              )}
            </div>

            <div style={{ fontSize: "13px", lineHeight: "1.8" }}>
              <div><strong>Receipt No:</strong> {selectedReceipt.transaction_id}</div>
              <div><strong>Date:</strong> {new Date(selectedReceipt.payment_date).toLocaleString()}</div>
              <div><strong>Client:</strong> {selectedReceipt.full_name || selectedReceipt.client_name}</div>
              <div><strong>Plan:</strong> {selectedReceipt.membership_type || "Unlinked"}</div>
              <div><strong>Status:</strong> {selectedReceipt.payment_status}</div>
              {selectedReceipt.payment_status === "Voided" && selectedReceipt.void_reason && (
                <div style={{ color: "#991b1b" }}><strong>Void Reason:</strong> {selectedReceipt.void_reason}</div>
              )}
            </div>

            <div style={{ borderTop: "1px dashed #a1a1aa", borderBottom: "1px dashed #a1a1aa", padding: "10px 0", margin: "12px 0", display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "bold", textDecoration: selectedReceipt.payment_status === "Voided" ? "line-through" : "none" }}>
              <span>TOTAL PAID:</span>
              <span>₱{Number(selectedReceipt.amount).toFixed(2)}</span>
            </div>

            <p style={{ textAlign: "center", fontSize: "11px", color: "#52525b", margin: "8px 0 16px" }}>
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

const cardStyle = { background: "#ffffff", padding: "20px", borderRadius: "12px", border: "1px solid #e4e0d5", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" };
const labelStyle = { display: "block", fontSize: "12px", fontWeight: "600", color: "#3f3f46", marginBottom: "4px" };
const inputStyle = { padding: "10px", border: "1px solid #d4cfc3", borderRadius: "8px", fontSize: "14px", color: "#18181b" };
const btnPrimary = { padding: "10px 16px", background: "#d4a72c", color: "#18181b", border: "1px solid #b88e1d", borderRadius: "8px", cursor: "pointer", fontWeight: "700" };
const btnCancel = { padding: "10px 16px", background: "#ece8de", color: "#27272a", border: "1px solid #d8d2c5", borderRadius: "8px", cursor: "pointer", fontWeight: "600" };
const btnSmallDark = { padding: "5px 10px", background: "#1f2226", color: "#f5d061", border: "1px solid #c59b27", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnSmallAmber = { padding: "5px 10px", background: "#d4a72c", color: "#18181b", border: "1px solid #b88e1d", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnSmallGreen = { padding: "5px 10px", background: "#15803d", color: "#ffffff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnSmallRed = { padding: "5px 10px", background: "#dc2626", color: "#ffffff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" };
const btnDisabled = { padding: "5px 10px", background: "#e5e7eb", color: "#6b7280", border: "1px solid #d1d5db", borderRadius: "6px", cursor: "not-allowed", fontSize: "12px", fontWeight: "600" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "14px" };
const thTd = { padding: "10px 12px" };