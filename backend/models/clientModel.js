import pool from '../config/db.js';

const AUTO_REJECT_REASON = 'Trainer is unavailable, please choose another trainer';

// Helper: Convert 24-hour DB time (e.g. "09:00:00" or "17:00:00") to 12-hour format ("9:00 AM" or "5:00 PM")
const formatTime12Hour = (timeStr) => {
    if (!timeStr) return '';
    const parts = String(timeStr).split(':');
    const hour = parseInt(parts[0], 10);
    const minute = parts[1] || '00';
    if (isNaN(hour)) return timeStr;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minute} ${ampm}`;
};

// 2.1.1 Client login & account lookup
export const findClientByUsername = async (username) => {
    const [rows] = await pool.query(
        "SELECT u.user_id, u.username, u.password, u.role, u.account_status, c.client_id, c.full_name, c.email, c.contact_number FROM users u LEFT JOIN clients c ON u.user_id = c.user_id WHERE u.username = ? AND u.role = 'Client'",
        [username]
    );
    return rows;
};

// 2.1.2 Change password helpers
export const findUserById = async (userId) => {
    const [rows] = await pool.query(
        "SELECT user_id, username, password, role, account_status FROM users WHERE user_id = ?",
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

// 2.2.1 Membership information (returns array sorted by latest expiration_date)
export const findMembershipByClientId = async (clientId) => {
    await pool.query(
        "UPDATE memberships SET status = 'Expired' WHERE client_id = ? AND expiration_date < CURDATE() AND status = 'Active'",
        [clientId]
    );
    await pool.query(
        "UPDATE memberships SET status = 'Active' WHERE client_id = ? AND expiration_date >= CURDATE() AND start_date <= CURDATE() AND status = 'Expired'",
        [clientId]
    );

    const [rows] = await pool.query(
        `SELECT membership_id, client_id, membership_type,
                DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
                DATE_FORMAT(expiration_date, '%Y-%m-%d') AS expiration_date,
                status
         FROM memberships
         WHERE client_id = ?
         ORDER BY expiration_date DESC, membership_id DESC`,
        [clientId]
    );
    return rows;
};

// 2.2.2 Individual QR code
export const findClientQrById = async (clientId) => {
    const [rows] = await pool.query(
        `SELECT c.client_id, c.user_id, c.full_name, c.email, c.contact_number, c.qr_code, u.account_status
         FROM clients c
         JOIN users u ON c.user_id = u.user_id
         WHERE c.client_id = ?`,
        [clientId]
    );
    return rows;
};

// Auto-reject pending appointments older than 1 hour with English comment, free up slot & notify client
export const autoRejectExpiredPendingAppointments = async () => {
    try {
        const [expiredRows] = await pool.query(
            `SELECT a.appointment_id, a.availability_id, a.appointment_date, a.start_time, a.end_time,
                    c.user_id AS client_user_id, t.full_name AS trainer_name
             FROM appointments a
             JOIN clients c ON a.client_id = c.client_id
             JOIN trainers t ON a.trainer_id = t.trainer_id
             WHERE a.appointment_status = 'Pending' 
             AND a.created_at <= DATE_SUB(NOW(), INTERVAL 1 HOUR)`
        );

        for (const appt of expiredRows) {
            const [updateRes] = await pool.query(
                `UPDATE appointments 
                 SET appointment_status = 'Rejected', rejection_reason = ? 
                 WHERE appointment_id = ? AND appointment_status = 'Pending'`,
                [AUTO_REJECT_REASON, appt.appointment_id]
            );

            if (updateRes.affectedRows > 0) {
                if (appt.availability_id) {
                    await pool.query(
                        "UPDATE trainer_availability SET slot_status = 'Available' WHERE availability_id = ?",
                        [appt.availability_id]
                    );
                }

                if (appt.client_user_id) {
                    const dateObj = new Date(appt.appointment_date);
                    const dateStr = !isNaN(dateObj)
                        ? dateObj.toISOString().split('T')[0]
                        : String(appt.appointment_date);
                    const msg = `Your appointment with ${appt.trainer_name} on ${dateStr} was automatically rejected after 1 hour. Reason: ${AUTO_REJECT_REASON}`;

                    await pool.query(
                        "INSERT INTO notifications (user_id, title, message, is_read) VALUES (?, ?, ?, 0)",
                        [appt.client_user_id, 'Appointment Rejected', msg]
                    );
                }
            }
        }
    } catch (err) {
        console.error("Auto-reject check skipped or error:", err.message);
    }
};

// 2.3.1 Trainer availability (Excludes trainers who manually rejected this client, except 1-hr auto-rejections)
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
                 AND rejection_reason != ?
             )
             ORDER BY ta.available_date ASC, ta.start_time ASC`,
            [clientId, AUTO_REJECT_REASON]
        );
        return rows;
    }

    const [rows] = await pool.query(
        "SELECT ta.availability_id, t.trainer_id, t.full_name AS trainer_name, ta.available_date, ta.start_time, ta.end_time FROM trainer_availability ta JOIN trainers t ON ta.trainer_id = t.trainer_id WHERE ta.slot_status = 'Available' ORDER BY ta.available_date ASC, ta.start_time ASC"
    );
    return rows;
};

// 2.3.2 Appointment request helpers
export const checkActiveMembership = async (clientId) => {
    const [rows] = await pool.query(
        `SELECT membership_id, membership_type, start_date, expiration_date, status
         FROM memberships
         WHERE client_id = ?
           AND status = 'Active'
           AND expiration_date >= CURDATE()
         ORDER BY expiration_date DESC
         LIMIT 1`,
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
        `SELECT appointment_id FROM appointments
         WHERE client_id = ? AND availability_id = ? AND appointment_status IN ('Pending', 'Accepted')`,
        [clientId, availabilityId]
    );
    return rows;
};

export const insertAppointment = async ({ client_id, trainer_id, availability_id, appointment_date, start_time, end_time }) => {
    const [result] = await pool.query(
        `INSERT INTO appointments (client_id, trainer_id, availability_id, appointment_date, start_time, end_time, appointment_status)
         VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
        [client_id, trainer_id, availability_id, appointment_date, start_time, end_time]
    );

    if (availability_id) {
        await pool.query(
            "UPDATE trainer_availability SET slot_status = 'Booked' WHERE availability_id = ?",
            [availability_id]
        );
    }

    const [trainerRows] = await pool.query("SELECT user_id FROM trainers WHERE trainer_id = ?", [trainer_id]);
    const [clientRows] = await pool.query("SELECT full_name FROM clients WHERE client_id = ?", [client_id]);

    if (trainerRows.length > 0 && clientRows.length > 0) {
        const dateObj = new Date(appointment_date);
        const dateStr = !isNaN(dateObj) ? dateObj.toISOString().split('T')[0] : String(appointment_date);
        const formattedStart = formatTime12Hour(start_time);
        const formattedEnd = formatTime12Hour(end_time);
        const msg = `${clientRows[0].full_name} requested a training appointment on ${dateStr} (${formattedStart} - ${formattedEnd}).`;
        await pool.query(
            "INSERT INTO notifications (user_id, title, message, is_read) VALUES (?, 'New Appointment Request', ?, 0)",
            [trainerRows[0].user_id, msg]
        );
    }

    return result.insertId;
};

// 2.3.3 Appointment status, schedule change request, and cancellation
export const findAppointmentsByClientId = async (clientId) => {
    try {
        const [rows] = await pool.query(
            `SELECT a.appointment_id, a.trainer_id, a.availability_id,
                    a.appointment_date, a.start_time, a.end_time,
                    a.appointment_status, a.rejection_reason,
                    a.change_request_status, a.requested_date, a.requested_start_time, a.requested_end_time,
                    a.referred_by_trainer_id, a.referral_reason,
                    t.full_name AS trainer_name,
                    rt.full_name AS referred_by_trainer_name
             FROM appointments a
             JOIN trainers t ON a.trainer_id = t.trainer_id
             LEFT JOIN trainers rt ON a.referred_by_trainer_id = rt.trainer_id
             WHERE a.client_id = ?
             ORDER BY a.appointment_date DESC, a.start_time DESC, a.appointment_id DESC`,
            [clientId]
        );
        return rows;
    } catch (err) {
        console.error("Full appointments query failed, using fallback:", err.message);
        const [fallbackRows] = await pool.query(
            `SELECT a.appointment_id, a.trainer_id, a.availability_id,
                    a.appointment_date, a.start_time, a.end_time,
                    a.appointment_status, a.rejection_reason,
                    t.full_name AS trainer_name
             FROM appointments a
             JOIN trainers t ON a.trainer_id = t.trainer_id
             WHERE a.client_id = ?
             ORDER BY a.appointment_id DESC`,
            [clientId]
        );
        return fallbackRows;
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

// 2.3.4 Cancel appointment (Sets status to 'Cancelled', frees up slot, and notifies assigned trainer)
export const cancelAppointmentById = async (appointmentId) => {
    const [rows] = await pool.query(
        `SELECT a.availability_id, a.appointment_status, a.appointment_date, a.start_time, a.end_time,
                c.full_name AS client_name, t.user_id AS trainer_user_id
         FROM appointments a
         JOIN clients c ON a.client_id = c.client_id
         JOIN trainers t ON a.trainer_id = t.trainer_id
         WHERE a.appointment_id = ?`,
        [appointmentId]
    );

    if (rows.length === 0) return 0;
    const appt = rows[0];

    let result;
    try {
        [result] = await pool.query(
            "UPDATE appointments SET appointment_status = 'Cancelled', change_request_status = 'None' WHERE appointment_id = ?",
            [appointmentId]
        );
    } catch (err) {
        [result] = await pool.query(
            "UPDATE appointments SET appointment_status = 'Cancelled' WHERE appointment_id = ?",
            [appointmentId]
        );
    }

    if (result.affectedRows > 0) {
        if (appt.availability_id) {
            await pool.query(
                "UPDATE trainer_availability SET slot_status = 'Available' WHERE availability_id = ?",
                [appt.availability_id]
            );
        }

        if (appt.trainer_user_id) {
            const dateObj = new Date(appt.appointment_date);
            const dateStr = !isNaN(dateObj) ? dateObj.toISOString().split('T')[0] : String(appt.appointment_date);
            const formattedStart = formatTime12Hour(appt.start_time);
            const formattedEnd = formatTime12Hour(appt.end_time);
            const msg = `${appt.client_name} cancelled their appointment on ${dateStr} (${formattedStart} - ${formattedEnd}).`;

            await pool.query(
                "INSERT INTO notifications (user_id, title, message, is_read) VALUES (?, ?, ?, 0)",
                [appt.trainer_user_id, 'Appointment Cancelled', msg]
            );
        }
    }

    return result.affectedRows;
};

// 2.4.1 Fitness progress records
export const findFitnessProgressByClientId = async (clientId) => {
    const [rows] = await pool.query(
        `SELECT fp.progress_id, t.full_name AS trainer_name,
                fp.height_cm, fp.weight_kg, fp.bmi, fp.remarks, fp.recorded_date
         FROM fitness_progress fp
         LEFT JOIN trainers t ON fp.trainer_id = t.trainer_id
         WHERE fp.client_id = ?
         ORDER BY fp.recorded_date DESC, fp.progress_id DESC`,
        [clientId]
    );
    return rows;
};

// 2.5.1 & 2.5.2 Client notifications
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