import pool from "../config/db.js";
const db = pool;

// ==================== DASHBOARD SUMMARY (1.1.1) ====================

export const countRegisteredMembers = async () => {
    const [rows] = await pool.query(`
        SELECT COUNT(*) AS total 
        FROM clients c 
        INNER JOIN users u ON c.user_id = u.user_id 
        WHERE u.account_status = 'Active'
    `);
    return rows[0].total;
};

export const countActiveMemberships = async () => {
    const [rows] = await pool.query(`
        SELECT COUNT(*) AS total
        FROM memberships m
        INNER JOIN (
            SELECT client_id, MAX(membership_id) AS latest_id
            FROM memberships
            GROUP BY client_id
        ) latest ON m.membership_id = latest.latest_id
        WHERE m.status = 'Active'
    `);
    return rows[0].total;
};

export const countExpiredMemberships = async () => {
    const [rows] = await pool.query(`
        SELECT COUNT(*) AS total
        FROM memberships m
        INNER JOIN (
            SELECT client_id, MAX(membership_id) AS latest_id
            FROM memberships
            GROUP BY client_id
        ) latest ON m.membership_id = latest.latest_id
        WHERE m.status = 'Expired'
    `);
    return rows[0].total;
};

export const countTodayAttendance = async () => {
    const [rows] = await pool.query(
        "SELECT COUNT(*) AS total FROM attendance WHERE attendance_date = CURDATE()"
    );
    return rows[0].total;
};

// ==================== ACCOUNT CREATION (1.2) ====================

// read - check kung existing na ang username sa users table
export const findUserByUsername = async (username) => {
    const [rows] = await pool.query(
        "SELECT user_id FROM users WHERE username = ?",
        [username]
    );
    return rows[0];
};

// read - check kung existing na ang email sa clients table
export const findClientByEmail = async (email) => {
    const [rows] = await pool.query(
        "SELECT client_id FROM clients WHERE email = ?",
        [email]
    );
    return rows[0];
};

// read - check kung existing na ang email sa trainers table
export const findTrainerByEmail = async (email) => {
    const [rows] = await pool.query(
        "SELECT trainer_id FROM trainers WHERE email = ?",
        [email]
    );
    return rows[0];
};

// insert - 1.2.1 Create Client Account (users + clients table)
export const insertClientAccount = async (clientData) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Insert sa `users` table
        const [userResult] = await connection.query(
            "INSERT INTO users (username, password, role, account_status) VALUES (?, ?, 'Client', 'Active')",
            [clientData.username, clientData.hashedPassword]
        );
        const userId = userResult.insertId;

        // 2. Insert sa `clients` table
        const [clientResult] = await connection.query(
            "INSERT INTO clients (user_id, full_name, email, contact_number, qr_code) VALUES (?, ?, ?, ?, ?)",
            [userId, clientData.full_name, clientData.email, clientData.contact_number, clientData.qr_code]
        );
        const clientId = clientResult.insertId;

        await connection.commit();
        return { user_id: userId, client_id: clientId };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

// insert - 1.2.2 Create Trainer Account (users + trainers table)
export const insertTrainerAccount = async (trainerData) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Insert sa `users` table
        const [userResult] = await connection.query(
            "INSERT INTO users (username, password, role, account_status) VALUES (?, ?, 'Trainer', 'Active')",
            [trainerData.username, trainerData.hashedPassword]
        );
        const userId = userResult.insertId;

        // 2. Insert sa `trainers` table
        const [trainerResult] = await connection.query(
            "INSERT INTO trainers (user_id, full_name, email, contact_number) VALUES (?, ?, ?, ?)",
            [userId, trainerData.full_name, trainerData.email, trainerData.contact_number]
        );
        const trainerId = trainerResult.insertId;

        await connection.commit();
        return { user_id: userId, trainer_id: trainerId };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

// Get all clients (for Frontend dropdowns in Membership & Cash Payment forms)
export const getAllClients = async () => {
    const [rows] = await db.query(`
        SELECT 
            c.client_id,
            c.user_id,
            c.full_name,
            c.email,
            c.contact_number,
            c.qr_code,
            COALESCE(u.account_status, 'Active') AS account_status
        FROM clients c
        LEFT JOIN users u ON c.user_id = u.user_id
        WHERE COALESCE(u.account_status, 'Active') = 'Active'
        ORDER BY c.full_name ASC
    `);
    return rows;
};

// ==================== EDIT ACCOUNT DETAILS (ADD-ON) ====================

export const findUserByUsernameExcludingId = async (username, excludeUserId) => {
    const [rows] = await pool.query(
        "SELECT user_id FROM users WHERE username = ? AND user_id != ?",
        [username, excludeUserId]
    );
    return rows[0];
};

export const findClientByEmailExcludingUserId = async (email, excludeUserId) => {
    const [rows] = await pool.query(
        "SELECT client_id FROM clients WHERE email = ? AND user_id != ?",
        [email, excludeUserId]
    );
    return rows[0];
};

export const findTrainerByEmailExcludingUserId = async (email, excludeUserId) => {
    const [rows] = await pool.query(
        "SELECT trainer_id FROM trainers WHERE email = ? AND user_id != ?",
        [email, excludeUserId]
    );
    return rows[0];
};

export const updateClientAccountDetails = async (userId, { username, full_name, email, contact_number }) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        await connection.query(
            "UPDATE users SET username = ? WHERE user_id = ?",
            [username, userId]
        );

        await connection.query(
            "UPDATE clients SET full_name = ?, email = ?, contact_number = ? WHERE user_id = ?",
            [full_name, email, contact_number, userId]
        );

        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

export const updateTrainerAccountDetails = async (userId, { username, full_name, email, contact_number }) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        await connection.query(
            "UPDATE users SET username = ? WHERE user_id = ?",
            [username, userId]
        );

        await connection.query(
            "UPDATE trainers SET full_name = ?, email = ?, contact_number = ? WHERE user_id = ?",
            [full_name, email, contact_number, userId]
        );

        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

// ==========================================
// 1.3 MEMBERSHIP MANAGEMENT
// ==========================================


// Check if client exists
export const findClientById = async (clientId) => {
    const [rows] = await db.query(
        `SELECT c.*, COALESCE(u.account_status, 'Active') AS account_status
         FROM clients c
         LEFT JOIN users u ON c.user_id = u.user_id
         WHERE c.client_id = ?`,
        [clientId]
    );
    return rows[0];
};

// 1.3.2 Sync expired memberships automatically based on current date
export const syncMembershipStatuses = async () => {
    await db.query(`
        UPDATE memberships 
        SET status = 'Expired' 
        WHERE expiration_date < CURDATE() AND status = 'Active'
    `);
    await db.query(`
        UPDATE memberships 
        SET status = 'Active' 
        WHERE expiration_date >= CURDATE() AND start_date <= CURDATE() AND status = 'Expired'
    `);
};

// 1.3.1 Create Membership Record
export const createMembership = async ({ client_id, membership_type, start_date, expiration_date, status }) => {
    const [result] = await db.query(
        `INSERT INTO memberships (client_id, membership_type, start_date, expiration_date, status) 
         VALUES (?, ?, ?, ?, ?)`,
        [client_id, membership_type, start_date, expiration_date, status]
    );
    return result.insertId;
};

// Check kung may active o overlapping membership na ang client
export const findOverlappingOrActiveMembership = async (clientId, startDate, expirationDate) => {
    const [rows] = await db.query(
        `SELECT 
            membership_id,
            membership_type,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(expiration_date, '%Y-%m-%d') AS expiration_date,
            status
         FROM memberships
         WHERE client_id = ?
           AND (
               (status = 'Active' AND expiration_date >= CURDATE())
               OR (start_date <= ? AND expiration_date >= ?)
           )
         ORDER BY expiration_date DESC
         LIMIT 1`,
        [clientId, expirationDate, startDate]
    );
    return rows[0];
};

// Check kung may active o overlapping membership excluding specific membership_id (for edits)
export const findOverlappingOrActiveMembershipExcludingId = async (clientId, startDate, expirationDate, excludeMembershipId) => {
    const [rows] = await db.query(
        `SELECT 
            membership_id,
            membership_type,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(expiration_date, '%Y-%m-%d') AS expiration_date,
            status
         FROM memberships
         WHERE client_id = ?
           AND membership_id != ?
           AND (
               (status = 'Active' AND expiration_date >= CURDATE() AND ? <= expiration_date)
               OR (start_date <= ? AND expiration_date >= ?)
           )
         ORDER BY expiration_date DESC
         LIMIT 1`,
        [clientId, excludeMembershipId, startDate, expirationDate, startDate]
    );
    return rows[0];
};

// Get all memberships (with client info)
export const getAllMemberships = async () => {
    const [rows] = await db.query(`
        SELECT 
            m.membership_id,
            m.client_id,
            c.full_name,
            c.email,
            c.contact_number,
            c.qr_code,
            COALESCE(u.account_status, 'Active') AS account_status,
            m.membership_type,
            DATE_FORMAT(m.start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(m.expiration_date, '%Y-%m-%d') AS expiration_date,
            m.status      
        FROM memberships m
        INNER JOIN clients c ON m.client_id = c.client_id
        LEFT JOIN users u ON c.user_id = u.user_id
        ORDER BY 
            CASE WHEN COALESCE(u.account_status, 'Active') = 'Inactive' THEN 1 ELSE 0 END ASC,
            m.membership_id DESC
    `);
    return rows;
};
// Find single membership by ID
export const findMembershipById = async (membershipId) => {
    const [rows] = await db.query(
        `SELECT 
            m.membership_id,
            m.client_id,
            c.full_name,
            COALESCE(u.account_status, 'Active') AS account_status,
            m.membership_type,
            DATE_FORMAT(m.start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(m.expiration_date, '%Y-%m-%d') AS expiration_date,
            m.status
         FROM memberships m
         INNER JOIN clients c ON m.client_id = c.client_id
         LEFT JOIN users u ON c.user_id = u.user_id
         WHERE m.membership_id = ?`,
        [membershipId]
    );
    return rows[0];
};

// 1.3.1 Update Membership Record
export const updateMembershipById = async (membershipId, { membership_type, start_date, expiration_date, status }) => {
    const [result] = await db.query(
        `UPDATE memberships 
         SET membership_type = ?, start_date = ?, expiration_date = ?, status = ?
         WHERE membership_id = ?`,
        [membership_type, start_date, expiration_date, status, membershipId]
    );
    return result.affectedRows;
};

// Auto-renew an Expired membership when Paid in Cash Payments
export const renewMembershipDates = async (membershipId, { start_date, expiration_date }) => {
    const [result] = await db.query(
        `UPDATE memberships
         SET start_date = ?, expiration_date = ?, status = 'Active'
         WHERE membership_id = ?`,
        [start_date, expiration_date, membershipId]
    );
    return result.affectedRows;
};

export const getAllUsers = async () => {
    const [rows] = await db.query(`
        SELECT 
            u.user_id, u.username, u.role, u.account_status,
            c.client_id, c.qr_code,
            COALESCE(c.full_name, t.full_name, 'System Admin') AS full_name,
            COALESCE(c.email, t.email) AS email,
            COALESCE(c.contact_number, t.contact_number) AS contact_number
        FROM users u
        LEFT JOIN clients c ON u.user_id = c.user_id
        LEFT JOIN trainers t ON u.user_id = t.user_id
        ORDER BY 
            CASE u.role
                WHEN 'Client' THEN 1
                WHEN 'Trainer' THEN 2
                WHEN 'Admin' THEN 3
                ELSE 4
            END ASC,
            CASE WHEN COALESCE(u.account_status, 'Active') = 'Inactive' THEN 1 ELSE 0 END ASC,
            u.user_id DESC
    `);
    return rows;
};

export const findUserById = async (userId) => {
    const [rows] = await db.query("SELECT * FROM users WHERE user_id = ?", [userId]);
    return rows[0];
};

export const deleteUserById = async (userId) => {
    const [result] = await db.query(
        `UPDATE users 
         SET account_status = IF(account_status = 'Active', 'Inactive', 'Active') 
         WHERE user_id = ?`,
        [userId]
    );
    return result.affectedRows;
};

// ==========================================
// 1.4 CASH PAYMENT MANAGEMENT
// ==========================================

// 1.4.1 Record Cash Payment
export const createPayment = async ({ transaction_id, client_id, membership_id, amount, payment_status, payment_date }) => {
    const [result] = await db.query(
        `INSERT INTO payments (transaction_id, client_id, membership_id, amount, payment_status, payment_date)
         VALUES (?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
        [transaction_id, client_id, membership_id || null, amount, payment_status, payment_date || null]
    );
    return result.insertId;
};

// Find single payment by ID (with client & membership details)
export const findPaymentById = async (paymentId) => {
    const [rows] = await db.query(
        `SELECT 
            p.payment_id,
            p.transaction_id,
            p.client_id,
            c.full_name,
            c.email,
            c.contact_number,
            p.membership_id,
            m.membership_type,
            p.amount,
            'Cash' AS payment_method,
            p.payment_status,
            p.void_reason,
            DATE_FORMAT(p.payment_date, '%Y-%m-%d %H:%i:%s') AS payment_date
         FROM payments p
         INNER JOIN clients c ON p.client_id = c.client_id
         LEFT JOIN memberships m ON p.membership_id = m.membership_id
         WHERE p.payment_id = ?`,
        [paymentId]
    );
    return rows[0];
};

// 1.4.2 View Payment Records (with search by client/transaction_id and filter by date/payment_status)
export const getAllPayments = async ({ search, date, status } = {}) => {
    let query = `
        SELECT 
            p.payment_id,
            p.transaction_id,
            p.client_id,
            c.full_name,
            c.email,
            c.contact_number,
            COALESCE(u.account_status, 'Active') AS account_status,
            p.membership_id,
            m.membership_type,
            p.amount,
            'Cash' AS payment_method,
            p.payment_status,
            p.void_reason,
            DATE_FORMAT(p.payment_date, '%Y-%m-%d %H:%i:%s') AS payment_date
        FROM payments p
        INNER JOIN clients c ON p.client_id = c.client_id
        LEFT JOIN users u ON c.user_id = u.user_id
        LEFT JOIN memberships m ON p.membership_id = m.membership_id
        WHERE 1=1
    `;
    const params = [];

    // Search by client name or transaction ID
    if (search && search.trim() !== "") {
        query += ` AND (c.full_name LIKE ? OR p.transaction_id LIKE ?)`;
        const wildcard = `%${search.trim()}%`;
        params.push(wildcard, wildcard);
    }

    // Filter by specific payment date (YYYY-MM-DD)
    if (date && date.trim() !== "") {
        query += ` AND DATE(p.payment_date) = ?`;
        params.push(date.trim());
    }

    // Filter by payment status ('Paid', 'Pending', or 'Voided')
    if (status && status.trim() !== "") {
        query += ` AND p.payment_status = ?`;
        params.push(status.trim());
    }

    query += ` ORDER BY p.payment_id DESC`;

    const [rows] = await db.query(query, params);
    return rows;
};

// Optional: Confirm pending payment as Paid
export const confirmCashPaymentById = async (paymentId) => {
    const [result] = await db.query(
        `UPDATE payments SET payment_status = 'Paid' WHERE payment_id = ?`,
        [paymentId]
    );
    return result.affectedRows;
};

// Update Pending payment record
export const updatePaymentById = async (paymentId, { client_id, membership_id, amount, payment_status }) => {
    const [result] = await db.query(
        `UPDATE payments 
         SET client_id = ?, membership_id = ?, amount = ?, payment_status = ?
         WHERE payment_id = ?`,
        [client_id, membership_id || null, amount, payment_status, paymentId]
    );
    return result.affectedRows;
};

// Check if a membership plan already has a Paid payment record
export const findPaidPaymentByMembershipId = async (membershipId, excludePaymentId = null) => {
    let query = `
        SELECT payment_id, transaction_id, amount, payment_status,
               DATE_FORMAT(payment_date, '%Y-%m-%d') AS payment_date
        FROM payments
        WHERE membership_id = ? AND payment_status = 'Paid'
    `;
    const params = [membershipId];

    if (excludePaymentId) {
        query += ` AND payment_id != ?`;
        params.push(excludePaymentId);
    }

    query += ` LIMIT 1`;
    const [rows] = await db.query(query, params);
    return rows[0];
};

// Void a payment record (audit trail: keeps record as 'Voided' with reason)
export const voidPaymentById = async (paymentId, voidReason) => {
    const [result] = await db.query(
        `UPDATE payments 
         SET payment_status = 'Voided', void_reason = ?
         WHERE payment_id = ?`,
        [voidReason, paymentId]
    );
    return result.affectedRows;
};

// ==========================================
// 1.5 QR CODE ATTENDANCE MANAGEMENT
// ==========================================

// 1.5.1 Find client by QR code (with user account_status)
export const findClientByQrCode = async (qrCode) => {
    const [rows] = await db.query(
        `SELECT 
            c.client_id,
            c.user_id,
            c.full_name,
            c.email,
            c.contact_number,
            c.qr_code,
            u.account_status
         FROM clients c
         INNER JOIN users u ON c.user_id = u.user_id
         WHERE c.qr_code = ?`,
        [qrCode]
    );
    return rows[0];
};

// Check if client currently has a valid Active membership today
export const findActiveMembershipByClientId = async (clientId) => {
    const [rows] = await db.query(
        `SELECT 
            membership_id,
            client_id,
            membership_type,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(expiration_date, '%Y-%m-%d') AS expiration_date,
            status
         FROM memberships
         WHERE client_id = ?
           AND status = 'Active'
           AND start_date <= CURDATE()
           AND expiration_date >= CURDATE()
         ORDER BY expiration_date DESC
         LIMIT 1`,
        [clientId]
    );
    return rows[0];
};

// Get client's latest membership (for clear error message if expired)
export const findLatestMembershipByClientId = async (clientId) => {
    const [rows] = await db.query(
        `SELECT 
            membership_id,
            membership_type,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(expiration_date, '%Y-%m-%d') AS expiration_date,
            status
         FROM memberships
         WHERE client_id = ?
         ORDER BY membership_id DESC
         LIMIT 1`,
        [clientId]
    );
    return rows[0];
};

// Check if client already checked in today (prevent duplicate scans)
export const findTodayAttendanceByClientId = async (clientId) => {
    const [rows] = await db.query(
        `SELECT 
            attendance_id,
            client_id,
            DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date,
            TIME_FORMAT(time_in, '%H:%i:%s') AS time_in
         FROM attendance
         WHERE client_id = ? AND attendance_date = CURDATE()
         LIMIT 1`,
        [clientId]
    );
    return rows[0];
};

// 1.5.1 Insert Attendance Record (client_id, current date, current time)
export const createAttendanceRecord = async (clientId) => {
    const [result] = await db.query(
        `INSERT INTO attendance (client_id, attendance_date, time_in)
         VALUES (?, CURDATE(), CURTIME())`,
        [clientId]
    );
    return result.insertId;
};

// Find single attendance record by ID (with client info)
export const findAttendanceById = async (attendanceId) => {
    const [rows] = await db.query(
        `SELECT 
            a.attendance_id,
            a.client_id,
            c.full_name,
            c.email,
            c.contact_number,
            c.qr_code,
            DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendance_date,
            TIME_FORMAT(a.time_in, '%H:%i:%s') AS time_in,
            DATE_FORMAT(a.time_in, '%h:%i %p') AS formatted_time
         FROM attendance a
         INNER JOIN clients c ON a.client_id = c.client_id
         WHERE a.attendance_id = ?`,
        [attendanceId]
    );
    return rows[0];
};

// 1.5.2 View and Search Attendance Records (search by client, filter by date)
export const getAllAttendance = async ({ search, date } = {}) => {
    let query = `
        SELECT 
            a.attendance_id,
            a.client_id,
            c.full_name,
            c.email,
            c.contact_number,
            c.qr_code,
            COALESCE(u.account_status, 'Active') AS account_status,
            DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendance_date,
            TIME_FORMAT(a.time_in, '%H:%i:%s') AS time_in,
            DATE_FORMAT(a.time_in, '%h:%i %p') AS formatted_time
        FROM attendance a
        INNER JOIN clients c ON a.client_id = c.client_id
        LEFT JOIN users u ON c.user_id = u.user_id
        WHERE 1=1
    `;
    const params = [];

    // Search by client name or QR code
    if (search && search.trim() !== "") {
        query += ` AND (c.full_name LIKE ? OR c.qr_code LIKE ?)`;
        const wildcard = `%${search.trim()}%`;
        params.push(wildcard, wildcard);
    }

    // Filter by attendance_date (YYYY-MM-DD)
    if (date && date.trim() !== "") {
        query += ` AND a.attendance_date = ?`;
        params.push(date.trim());
    }

    query += ` ORDER BY a.attendance_date DESC, a.time_in DESC, a.attendance_id DESC`;

    const [rows] = await db.query(query, params);
    return rows;
};

// Admin login lookup (users table, role = Admin)
export const findAdminByUsername = async (username) => {
    const [rows] = await db.query(
        "SELECT user_id, username, password, role, account_status FROM users WHERE username = ? AND role = 'Admin'",
        [username]
    );
    return rows[0];
};