import express from "express";
import {
    getDashboardSummary,
    createClientAccount,
    createTrainerAccount,
    getAllClients,
    getAllUsers,
    deleteUserAccount,
    updateUserAccountDetails,
    createMembership,
    getAllMemberships,
    updateMembership,
    recordCashPayment,
    getAllPayments,
    confirmCashPayment,
    updateCashPayment,
    voidCashPayment,
    scanQrAttendance,
    getAllAttendance,
    adminLogin,
    getClientQr
} from "../controller/adminController.js";

const router = express.Router();

// Admin login (bago) - walang admin login sa original backend
router.post("/login", adminLogin);

// 1.1.1 Display Dashboard Summary
router.get("/dashboard-summary", getDashboardSummary);

// 1.2.1 Create Client Account
router.post("/clients", createClientAccount);
router.get("/clients", getAllClients);
router.get("/clients/:id/qr", getClientQr);

// 1.2.2 Create Trainer Account
router.post("/trainers", createTrainerAccount);

// User Management
router.get("/users", getAllUsers);
router.delete("/users/:id", deleteUserAccount);
router.put("/users/:id", updateUserAccountDetails);

// 1.3.1 & 1.3.2 Membership Management
router.post("/memberships", createMembership);
router.get("/memberships", getAllMemberships);
router.put("/memberships/:id", updateMembership);

// 1.4.1 & 1.4.2 Cash Payment Management
router.post("/payments", recordCashPayment);
router.get("/payments", getAllPayments);
router.patch("/payments/:id/confirm", confirmCashPayment);
router.put("/payments/:id", updateCashPayment);
router.patch("/payments/:id/void", voidCashPayment);

// 1.5.1 & 1.5.2 QR Code Attendance Management
router.post("/attendance/scan", scanQrAttendance);
router.get("/attendance", getAllAttendance);

export default router;