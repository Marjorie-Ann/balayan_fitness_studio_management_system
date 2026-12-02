import pool from '../config/db.js';

// 2.1.1 Implement client login
export const findClientByUsername = async (username) => {
    const [rows] = await pool.query(
        "SELECT u.user_id, u.username, u.password, u.role, u.account_status, c.client_id, c.full_name, c.email, c.contact_number, c.qr_code FROM users u JOIN clients c ON u.user_id = c.user_id WHERE u.username = ? AND u.role = 'Client'",
        [username]
    );
    return rows;
};

// 2.1.2 Implement change password
export const findUserById = async (userId) => {
    const [rows] = await pool.query(
        "SELECT * FROM users WHERE user_id = ? AND role = 'Client'",
        [userId]
    );
    return rows;
};

export const updatePassword = async (userId, hashedPassword) => {
    const [result] = await pool.query(
        "UPDATE users SET password = ? WHERE user_id = ?",
        [hashedPassword, userId]
    );
    return result.affectedRows;
};

// 2.2.1 Membership information (Updated with dynamic expiration check)
export const findMembershipByClientId = async (clientId) => {
    const [rows] = await pool.query(
        `SELECT membership_id, membership_type, start_date, expiration_date,
        CASE WHEN expiration_date < CURDATE() THEN 'Expired' ELSE status END AS status
        FROM memberships WHERE client_id = ? ORDER BY expiration_date DESC`,
        [clientId]
    );
    return rows;
};

// 2.2.2 Individual QR code
export const findClientQrById = async (clientId) => {
    const [rows] = await pool.query(
        "SELECT client_id, full_name, qr_code FROM clients WHERE client_id = ?",
        [clientId]
    );
    return rows;
};

// Auto-reject pending appointments older than 1 hour (with NO rejection_reason) and free up slot
export const autoRejectExpiredPendingAppointments = async () => {
    try {
        const [expiredRows] = await pool.query(
            `SELECT appointment_id, availability_id 
             FROM appointments 
             WHERE appointment_status = 'Pending' 
             AND created_at <= DATE_SUB(NOW(), INTERVAL 1 HOUR)`
        );

        for (const appt of expiredRows) {
            await pool.query(
                `UPDATE appointments 
                 SET appointment_status = 'Rejected', rejection_reason = NULL 
                 WHERE appointment_id = ? AND appointment_status = 'Pending'`,
                [appt.appointment_id]
            );

            if (appt.availability_id) {
                await pool.query(
                    "UPDATE trainer_availability SET slot_status = 'Available' WHERE availability_id = ?",
                    [appt.availability_id]
                );
            }
        }
    } catch (err) {
        console.error("Auto-reject check skipped or error:", err.message);
    }
};

// 2.3.1 Trainer availability (Excludes trainers who manually rejected this client with a reason)
export const fetchAvailableTrainerSlots = async (clientId = null) => {
    if (clientId) {
        const [rows] = await pool.query(
            `SELECT ta.availability_id, t.trainer_id, t.full_name AS trainer_name, ta.available_date, ta.start_time, ta.end_time
             FROM trainer_availability ta
             JOIN trainers t ON ta.trainer_id = t.trainer_id
             WHERE ta.slot_status = 'Available'
             AND t.trainer_id NOT IN (
                 SELECT DISTINCT trainer_id
                 FROM appointments
                 WHERE client_id = ?
                 AND appointment_status = 'Rejected'
                 AND rejection_reason IS NOT NULL
                 AND TRIM(rejection_reason) != ''
             )
             ORDER BY ta.available_date ASC, ta.start_time ASC`,
            [clientId]
        );
        return rows;
    }

    const [rows] = await pool.query(
        "SELECT ta.availability_id, t.trainer_id, t.full_name AS trainer_name, ta.available_date, ta.start_time, ta.end_time FROM trainer_availability ta JOIN trainers t ON ta.trainer_id = t.trainer_id WHERE ta.slot_status = 'Available' ORDER BY ta.available_date ASC, ta.start_time ASC"
    );
    return rows;
};

// 2.3.2 Appointment request
export const checkActiveMembership = async (clientId) => {
    const [rows] = await pool.query(
        "SELECT * FROM memberships WHERE client_id = ? AND status = 'Active' AND expiration_date >= CURDATE()",
        [clientId]
    );
    return rows;
};

export const findAvailabilityById = async (availabilityId) => {
    const [rows] = await pool.query(
        "SELECT * FROM trainer_availability WHERE availability_id = ?",
        [availabilityId]
    );
    return rows;
};

export const checkDuplicateAppointment = async (clientId, availabilityId) => {
    const [rows] = await pool.query(
        "SELECT * FROM appointments WHERE client_id = ? AND availability_id = ? AND appointment_status NOT IN ('Rejected', 'Cancelled')",
        [clientId, availabilityId]
    );
    return rows;
};

// Helper function para i-format ang 24-hour time (hal. "08:00:00") sa "8:00 am"
const formatTime12Hour = (timeStr) => {
    if (!timeStr) return '';
    const [hoursStr, minutesStr] = String(timeStr).split(':');
    let hours = parseInt(hoursStr, 10);
    const minutes = minutesStr || '00';
    const period = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${period}`;
};

export const insertAppointment = async (data) => {
    const [result] = await pool.query(
        "INSERT INTO appointments (client_id, trainer_id, availability_id, appointment_date, start_time, end_time, appointment_status) VALUES (?, ?, ?, ?, ?, ?, 'Pending')",
        [data.client_id, data.trainer_id, data.availability_id, data.appointment_date, data.start_time, data.end_time]
    );

    // 1. Gawing 'Booked' agad ang slot sa trainer_availability
    if (data.availability_id) {
        await pool.query(
            "UPDATE trainer_availability SET slot_status = 'Booked' WHERE availability_id = ?",
            [data.availability_id]
        );
    }

    // 2. Mag-send ng notification sa napiling Trainer (aligned sa Objective 3.6.1)
    const [trainerRows] = await pool.query(
        "SELECT user_id FROM trainers WHERE trainer_id = ?",
        [data.trainer_id]
    );
    const [clientRows] = await pool.query(
        "SELECT full_name FROM clients WHERE client_id = ?",
        [data.client_id]
    );

    if (trainerRows.length > 0 && trainerRows[0].user_id) {
        const trainerUserId = trainerRows[0].user_id;
        const clientName = clientRows.length > 0 ? clientRows[0].full_name : 'A client';
        const dateObj = new Date(data.appointment_date);
        const dateStr = !isNaN(dateObj) ? dateObj.toISOString().split('T')[0] : String(data.appointment_date);
        
        const formattedStart = formatTime12Hour(data.start_time);
        const formattedEnd = formatTime12Hour(data.end_time);
        const msg = `${clientName} requested an appointment on ${dateStr} (${formattedStart} - ${formattedEnd}).`;

        await pool.query(
            "INSERT INTO notifications (user_id, title, message, is_read) VALUES (?, ?, ?, 0)",
            [trainerUserId, 'New Appointment Request', msg]
        );
    }

    return result.insertId;
};

// 2.3.3 Appointment status, schedule change request, and cancellation
export const findAppointmentsByClientId = async (clientId) => {
    try {
        const [rows] = await pool.query(
            `SELECT a.appointment_id, a.trainer_id, a.availability_id,
                    t.full_name AS trainer_name,
                    rt.full_name AS referred_by_trainer_name,
                    a.appointment_date, a.start_time, a.end_time,
                    a.appointment_status AS status, a.rejection_reason,
                    a.requested_new_availability_id, a.change_request_status
             FROM appointments a
             JOIN trainers t ON a.trainer_id = t.trainer_id
             LEFT JOIN trainers rt ON a.referred_by_trainer_id = rt.trainer_id
             WHERE a.client_id = ?
             ORDER BY a.appointment_date DESC, a.start_time DESC`,
            [clientId]
        );
        return rows;
    } catch (err) {
        const [rows] = await pool.query(
            `SELECT a.appointment_id, a.trainer_id, a.availability_id,
                    t.full_name AS trainer_name,
                    a.appointment_date, a.start_time, a.end_time,
                    a.appointment_status AS status, a.rejection_reason,
                    a.requested_new_availability_id, a.change_request_status
             FROM appointments a
             JOIN trainers t ON a.trainer_id = t.trainer_id
             WHERE a.client_id = ?
             ORDER BY a.appointment_date DESC, a.start_time DESC`,
            [clientId]
        );
        return rows;
    }
};

export const findAppointmentById = async (appointmentId) => {
    const [rows] = await pool.query(
        "SELECT * FROM appointments WHERE appointment_id = ?",
        [appointmentId]
    );
    return rows;
};

export const updateScheduleChangeRequest = async (appointmentId, newAvailabilityId) => {
    const [result] = await pool.query(
        "UPDATE appointments SET requested_new_availability_id = ?, change_request_status = 'Pending' WHERE appointment_id = ?",
        [newAvailabilityId, appointmentId]
    );
    return result.affectedRows;
};

// 100% WBS-Aligned: Updates status to 'Cancelled' and frees slot without extra non-WBS notification inserts
export const cancelAppointmentById = async (appointmentId) => {
    const [rows] = await pool.query(
        "SELECT availability_id, appointment_status FROM appointments WHERE appointment_id = ?",
        [appointmentId]
    );

    if (rows.length === 0) return 0;
    const appt = rows[0];

    const [result] = await pool.query(
        "UPDATE appointments SET appointment_status = 'Cancelled', change_request_status = 'None' WHERE appointment_id = ?",
        [appointmentId]
    );

    if (result.affectedRows > 0 && appt.availability_id) {
        await pool.query(
            "UPDATE trainer_availability SET slot_status = 'Available' WHERE availability_id = ?",
            [appt.availability_id]
        );
    }

    return result.affectedRows;
};

// 2.4.1 Fitness progress records
export const findFitnessProgressByClientId = async (clientId) => {
    const [rows] = await pool.query(
        "SELECT fp.progress_id, fp.height_cm, fp.weight_kg, fp.bmi, fp.remarks, fp.recorded_date, t.full_name AS trainer_name FROM fitness_progress fp LEFT JOIN trainers t ON fp.trainer_id = t.trainer_id WHERE fp.client_id = ? ORDER BY fp.recorded_date DESC",
        [clientId]
    );
    return rows;
};

// 2.5.1 Client notifications
export const findNotificationsByUserId = async (userId) => {
    const [rows] = await pool.query(
        "SELECT notification_id, title, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC",
        [userId]
    );
    return rows;
};

export const markNotificationAsRead = async (notificationId) => {
    const [result] = await pool.query(
        "UPDATE notifications SET is_read = 1 WHERE notification_id = ?",
        [notificationId]
    );
    return result.affectedRows;
};