import * as adminService from "../services/adminService.js";

const handleError = (res, err) => {
    const status = err.statusCode || 500;
    return res.status(status).json({
        success: false,
        message: err.message || "Internal server error."
    });
};

// ==================== ADMIN LOGIN ====================
export const adminLogin = async (req, res) => {
    try {
        const user = await adminService.adminLogin(req.body);
        return res.status(200).json({
            success: true,
            message: "Admin login successful.",
            user
        });
    } catch (err) {
        return handleError(res, err);
    }
};

// ==================== DASHBOARD SUMMARY ====================
export const getDashboardSummary = async (req, res) => {
    try {
        const data = await adminService.getDashboardSummary();
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const getAllClients = async (req, res) => {
    try {
        const data = await adminService.getAllClients();
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const getClientQr = async (req, res) => {
    try {
        const data = await adminService.getClientQr(req.params.id);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
};

// ==================== ACCOUNT CREATION & USERS ====================
export const createClientAccount = async (req, res) => {
    try {
        const data = await adminService.createClientAccount(req.body);
        return res.status(201).json({ success: true, message: "Client account created.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const createTrainerAccount = async (req, res) => {
    try {
        const data = await adminService.createTrainerAccount(req.body);
        return res.status(201).json({ success: true, message: "Trainer account created.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const getAllUsers = async (req, res) => {
    try {
        const data = await adminService.getAllUsers();
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const deleteUserAccount = async (req, res) => {
    try {
        const data = await adminService.deleteUserAccount(req.params.id);
        return res.status(200).json({ success: true, message: "User account deleted.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const updateUserAccountDetails = async (req, res) => {
    try {
        const data = await adminService.updateUserAccountDetails(req.params.id, req.body);
        return res.status(200).json({ success: true, message: "Account details updated.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

// ==================== MEMBERSHIP MANAGEMENT ====================
export const createMembership = async (req, res) => {
    try {
        const data = await adminService.createMembership(req.body);
        return res.status(201).json({ success: true, message: "Membership created.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const getAllMemberships = async (req, res) => {
    try {
        const data = await adminService.getAllMemberships();
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const updateMembership = async (req, res) => {
    try {
        const data = await adminService.updateMembership(req.params.id, req.body);
        return res.status(200).json({ success: true, message: "Membership updated.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

// ==================== CASH PAYMENT MANAGEMENT ====================
export const recordCashPayment = async (req, res) => {
    try {
        const data = await adminService.recordCashPayment(req.body);
        return res.status(201).json({ success: true, message: "Cash payment recorded.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const getAllPayments = async (req, res) => {
    try {
        const data = await adminService.getAllPayments(req.query);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const confirmCashPayment = async (req, res) => {
    try {
        const data = await adminService.confirmCashPayment(req.params.id);
        return res.status(200).json({ success: true, message: "Cash payment confirmed.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const updateCashPayment = async (req, res) => {
    try {
        const data = await adminService.updateCashPayment(req.params.id, req.body);
        return res.status(200).json({ success: true, message: "Payment updated.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const voidCashPayment = async (req, res) => {
    try {
        const reason = req.body.void_reason || req.body.reason;
        const data = await adminService.voidCashPayment(req.params.id, reason);
        return res.status(200).json({ success: true, message: "Payment receipt voided.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

// ==================== QR CODE ATTENDANCE ====================
export const scanQrAttendance = async (req, res) => {
    try {
        const qrCode = req.body.qr_code || req.body.qrCode;
        const data = await adminService.scanQrAttendance(qrCode);
        return res.status(201).json({ success: true, message: "Attendance recorded.", data });
    } catch (err) {
        return handleError(res, err);
    }
};

export const getAllAttendance = async (req, res) => {
    try {
        const data = await adminService.getAllAttendance(req.query);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
};