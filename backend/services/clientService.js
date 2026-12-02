import * as clientModel from '../models/clientModel.js';
import ValidationError from '../utils/ValidationError.js';
import validator from 'validator';
import bcrypt from 'bcryptjs';

// 2.1.1 Implement client login and logout
export const login = async (user) => {
    if (!user.username || !user.password) {
        throw new ValidationError("Username and password required", 400);
    }

    const existing = await clientModel.findClientByUsername(user.username);

    if (existing.length === 0) {
        throw new ValidationError("Invalid username or password", 400);
    }

    const client = existing[0];

    if (client.role && String(client.role).trim().toLowerCase() !== 'client') {
        throw new ValidationError("Access denied. This login is for client accounts only.", 403);
    }

    if (String(client.account_status || 'Active').trim().toLowerCase() !== 'active') {
        throw new ValidationError("Account is inactive. Please contact admin.", 403);
    }

    const isHashed = String(client.password).startsWith('$2');
    const isCorrectPassword = isHashed
        ? await bcrypt.compare(user.password, client.password)
        : user.password === client.password;

    if (!isCorrectPassword) {
        throw new ValidationError("Invalid username or password", 400);
    }

    return {
        user_id: client.user_id,
        client_id: client.client_id,
        username: client.username,
        full_name: client.full_name,
        role: client.role
    };
};

export const logout = async () => {
    return "Logout successful";
};

// 2.1.2 Implement change password
export const changePassword = async (data) => {
    if (!data.user_id || !data.currentPassword || !data.newPassword || !data.confirmPassword) {
        throw new ValidationError("All fields are required", 400);
    }

    if (data.newPassword !== data.confirmPassword) {
        throw new ValidationError("New password and confirm password do not match", 400);
    }

    if (!validator.isStrongPassword(data.newPassword)) {
        throw new ValidationError("New password is not strong enough", 400);
    }

    const existing = await clientModel.findUserById(data.user_id);

    if (existing.length === 0) {
        throw new ValidationError("Client account not found", 404);
    }

    const isMatch = await bcrypt.compare(data.currentPassword, existing[0].password);

    if (!isMatch) {
        throw new ValidationError("Current password is incorrect", 400);
    }

    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(data.newPassword, salt);

    await clientModel.updatePassword(data.user_id, hashedPassword);
    return "Password updated successfully";
};

// 2.2.1 Membership information
export const getMembership = async (clientId) => {
    const memberships = await clientModel.findMembershipByClientId(clientId);

    if (memberships.length === 0) {
        throw new ValidationError("No membership records found", 404);
    }

    return memberships;
};

// 2.2.2 Individual QR code
export const getQrCode = async (clientId) => {
    const client = await clientModel.findClientQrById(clientId);

    if (client.length === 0) {
        throw new ValidationError("Client not found", 404);
    }

    return client[0];
};

// 2.3.1 Trainer availability
export const getTrainerAvailability = async (clientId = null) => {
    await clientModel.autoRejectExpiredPendingAppointments();
    const slots = await clientModel.fetchAvailableTrainerSlots(clientId);
    return slots;
};

// 2.3.2 Appointment request
export const requestAppointment = async (data) => {
    if (!data.client_id || !data.availability_id) {
        throw new ValidationError("Client ID and availability slot are required", 400);
    }

    const activeMembership = await clientModel.checkActiveMembership(data.client_id);
    if (activeMembership.length === 0) {
        throw new ValidationError("Active membership is required to book an appointment", 400);
    }

    const slotRows = await clientModel.findAvailabilityById(data.availability_id);
    if (slotRows.length === 0 || slotRows[0].slot_status !== 'Available') {
        throw new ValidationError("Selected time slot is no longer available", 400);
    }

    const duplicate = await clientModel.checkDuplicateAppointment(data.client_id, data.availability_id);
    if (duplicate.length > 0) {
        throw new ValidationError("You already requested this time slot", 409);
    }

    const slot = slotRows[0];
    const appointmentId = await clientModel.insertAppointment({
        client_id: data.client_id,
        trainer_id: slot.trainer_id,
        availability_id: slot.availability_id,
        appointment_date: slot.available_date,
        start_time: slot.start_time,
        end_time: slot.end_time
    });

    return appointmentId;
};

// 2.3.3 Appointment status, schedule change request, and cancellation
export const getAppointments = async (clientId) => {
    await clientModel.autoRejectExpiredPendingAppointments();
    const appointments = await clientModel.findAppointmentsByClientId(clientId);
    return appointments;
};

export const requestScheduleChange = async (data) => {
    if (!data.appointment_id || !data.requested_new_availability_id) {
        throw new ValidationError("Appointment ID and new schedule slot are required", 400);
    }

    await clientModel.autoRejectExpiredPendingAppointments();

    const appointment = await clientModel.findAppointmentById(data.appointment_id);
    if (appointment.length === 0) {
        throw new ValidationError("Appointment not found", 404);
    }

    if (appointment[0].appointment_status !== 'Accepted') {
        throw new ValidationError("Schedule change is only allowed after the trainer accepts your appointment", 400);
    }

    if (Number(appointment[0].availability_id) === Number(data.requested_new_availability_id)) {
        throw new ValidationError("Please select a different schedule slot", 400);
    }

    const newSlot = await clientModel.findAvailabilityById(data.requested_new_availability_id);
    if (newSlot.length === 0 || newSlot[0].slot_status !== 'Available') {
        throw new ValidationError("Requested new time slot is not available", 400);
    }

    if (Number(newSlot[0].trainer_id) !== Number(appointment[0].trainer_id)) {
        throw new ValidationError("Schedule change must be within the same trainer's available slots", 400);
    }

    const updated = await clientModel.updateScheduleChangeRequest(data.appointment_id, data.requested_new_availability_id);
    if (!updated) {
        throw new ValidationError("Failed to reschedule appointment. Please try again.", 400);
    }

    return updated;
};

export const cancelAppointment = async (appointmentId) => {
    if (!appointmentId) {
        throw new ValidationError("Appointment ID is required", 400);
    }

    const appointment = await clientModel.findAppointmentById(appointmentId);
    if (appointment.length === 0) {
        throw new ValidationError("Appointment not found", 404);
    }

    const currentStatus = appointment[0].appointment_status;
    if (!['Pending', 'Accepted'].includes(currentStatus)) {
        throw new ValidationError("Only pending or accepted upcoming appointments can be cancelled", 400);
    }

    const updated = await clientModel.cancelAppointmentById(appointmentId);
    return updated;
};

// 2.4.1 Fitness progress records
export const getFitnessProgress = async (clientId) => {
    const progress = await clientModel.findFitnessProgressByClientId(clientId);
    return progress;
};

// 2.5.1 Client notifications
export const getNotifications = async (userId) => {
    const notifications = await clientModel.findNotificationsByUserId(userId);
    return notifications;
};

export const markAsRead = async (notificationId) => {
    const updated = await clientModel.markNotificationAsRead(notificationId);
    if (updated === 0) {
        throw new ValidationError("Notification not found", 404);
    }
    return "Notification marked as read";
};