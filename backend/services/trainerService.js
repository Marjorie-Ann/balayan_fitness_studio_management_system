import bcrypt from 'bcryptjs';
import * as trainerModel from '../models/trainerModel.js';
import ValidationError from '../utils/ValidationError.js';

const MAX_CLIENTS_PER_TRAINER = 35;

const verifyPassword = async (plainPassword, storedPassword) => {
    const isHashed = String(storedPassword).startsWith('$2');
    return isHashed
        ? await bcrypt.compare(plainPassword, storedPassword)
        : plainPassword === storedPassword;
};

// Trainer login (supports both bcrypt-hashed and plain-text passwords)
export const login = async (user) => {
    if (!user.username || !user.password) {
        throw new ValidationError("Username and password are required", 400);
    }

    const existing = await trainerModel.findTrainerByUsername(user.username);

    if (existing.length === 0) {
        throw new ValidationError("Trainer account not found.", 404);
    }

    const trainer = existing[0];

    if (trainer.role && String(trainer.role).trim().toLowerCase() !== 'trainer') {
        throw new ValidationError("Access denied. This login is for trainer accounts only.", 403);
    }

    if (String(trainer.account_status || 'Active').trim().toLowerCase() !== 'active') {
        throw new ValidationError("Account is inactive. Please contact admin.", 403);
    }

    const isMatch = await verifyPassword(user.password, trainer.password);
    if (!isMatch) {
        throw new ValidationError("Invalid username or password.", 401);
    }

    return {
        message: "Login successful",
        trainer: {
            user_id: trainer.user_id,
            username: trainer.username,
            full_name: trainer.full_name || trainer.username
        }
    };
};

export const logout = async () => {
    return "Logout successful";
};

// Trainer change password (supports both bcrypt-hashed and plain-text passwords)
export const changePassword = async (data) => {
    if (!data.username || !data.oldPassword || !data.newPassword || !data.confirmPassword) {
        throw new ValidationError("All fields are required.", 400);
    }

    if (data.newPassword !== data.confirmPassword) {
        throw new ValidationError("New password and confirm password do not match.", 400);
    }

    const existing = await trainerModel.findTrainerByUsername(data.username);

    if (existing.length === 0) {
        throw new ValidationError("Trainer account not found. Please contact admin.", 404);
    }

    const trainer = existing[0];

    if (trainer.role && String(trainer.role).trim().toLowerCase() !== 'trainer') {
        throw new ValidationError("Access denied. This feature is for trainer accounts only.", 403);
    }

    if (String(trainer.account_status || 'Active').trim().toLowerCase() !== 'active') {
        throw new ValidationError("Account is inactive. Please contact admin.", 403);
    }

    const isOldMatch = await verifyPassword(data.oldPassword, trainer.password);
    if (!isOldMatch) {
        throw new ValidationError("Current password is incorrect.", 401);
    }

    if (data.oldPassword === data.newPassword) {
        throw new ValidationError("New password must be different from your current password.", 400);
    }

    const hashedNewPassword = await bcrypt.hash(data.newPassword, 10);
    await trainerModel.updatePassword(trainer.user_id, hashedNewPassword);
    return "Password updated successfully";
};

// Notifications
export const fetchNotifications = async (userId) => {
    return await trainerModel.getNotificationsByUserId(userId);
};

export const readSingleNotification = async (notificationId) => {
    await trainerModel.markSingleNotificationAsRead(notificationId);
    return "Notification marked as read";
};

export const readAllNotifications = async (userId) => {
    await trainerModel.markNotificationsAsRead(userId);
    return "All notifications marked as read";
};

// Appointments
export const fetchAppointments = async (userId) => {
    return await trainerModel.getAppointmentsByUserId(userId);
};

export const changeAppointmentStatus = async (appointmentId, status, rejectionReason = null) => {
    if (!['Accepted', 'Rejected'].includes(status)) {
        throw new ValidationError("Invalid appointment status.", 400);
    }

    if (status === 'Rejected' && (!rejectionReason || !rejectionReason.trim())) {
        throw new ValidationError("Rejection reason is required.", 400);
    }

    const details = await trainerModel.getAppointmentDetails(appointmentId);
    if (!details) {
        throw new ValidationError("Appointment not found.", 404);
    }

    if (status === 'Accepted' && details.appointment_status !== 'Accepted') {
        const stats = await trainerModel.getTrainerClientStats(details.trainer_id, details.client_id);
        if (!stats.isExistingClient && stats.activeClients >= MAX_CLIENTS_PER_TRAINER) {
            throw new ValidationError(`Trainer has reached the maximum limit of ${MAX_CLIENTS_PER_TRAINER} active clients.`, 400);
        }
    }

    await trainerModel.updateAppointmentStatus(appointmentId, status, rejectionReason ? rejectionReason.trim() : null);
    return `Appointment ${status.toLowerCase()} successfully`;
};

// Refer Accepted Appointment to Another Trainer
export const referClientToTrainer = async (appointmentId, newTrainerId, referralReason) => {
    if (!appointmentId || !newTrainerId) {
        throw new ValidationError("Please select both an accepted client schedule and a new trainer.", 400);
    }

    if (!referralReason || !referralReason.trim()) {
        throw new ValidationError("Please provide a reason for referring this client.", 400);
    }

    const details = await trainerModel.getAppointmentDetails(appointmentId);
    if (!details) {
        throw new ValidationError("Appointment not found.", 404);
    }

    if (details.appointment_status !== 'Accepted') {
        throw new ValidationError("Only accepted schedules can be referred to another trainer.", 400);
    }

    if (Number(details.trainer_id) === Number(newTrainerId)) {
        throw new ValidationError("Please select a different trainer for referral.", 400);
    }

    const stats = await trainerModel.getTrainerClientStats(newTrainerId, details.client_id);
    if (!stats.isExistingClient && stats.activeClients >= MAX_CLIENTS_PER_TRAINER) {
        throw new ValidationError(`Selected trainer has reached the maximum limit of ${MAX_CLIENTS_PER_TRAINER} active clients.`, 400);
    }

    const updated = await trainerModel.referAppointmentToTrainer(
        appointmentId,
        Number(newTrainerId),
        referralReason.trim()
    );

    if (!updated) {
        throw new ValidationError("Selected new trainer was not found.", 404);
    }

    return updated;
};

// Availability
export const fetchAvailability = async () => {
    return await trainerModel.getAvailabilityByUserId();
};

export const addAvailability = async (userId, { trainer_id, available_date, start_time, end_time }) => {
    if (!trainer_id || !available_date || !start_time || !end_time) {
        throw new ValidationError("All schedule fields are required.", 400);
    }

    if (start_time < '06:00' || end_time > '22:00' || start_time >= end_time) {
        throw new ValidationError("Schedule must be between 6:00 AM and 10:00 PM, and end time must be after start time.", 400);
    }

    const stats = await trainerModel.getTrainerClientStats(trainer_id);
    if (stats.activeClients >= MAX_CLIENTS_PER_TRAINER) {
        throw new ValidationError(`Selected trainer is already at full capacity (${MAX_CLIENTS_PER_TRAINER} clients).`, 400);
    }

    const created = await trainerModel.createAvailabilitySlot(trainer_id, available_date, start_time, end_time);
    if (!created) {
        throw new ValidationError("Selected trainer not found.", 404);
    }

    return {
        availability_id: created.insertId,
        trainer_id: created.trainer_id,
        user_id: created.user_id,
        full_name: created.full_name,
        available_date,
        start_time,
        end_time,
        slot_status: 'Available'
    };
};

export const removeAvailability = async (availabilityId) => {
    const affected = await trainerModel.deleteAvailabilitySlot(availabilityId);
    if (!affected) {
        throw new ValidationError("Slot cannot be deleted (may already be booked or not found).", 400);
    }
    return "Availability slot deleted";
};

// All Trainers
export const fetchAllTrainers = async () => {
    return await trainerModel.getAllTrainers();
};

// Trainer Clients & Fitness Progress
export const fetchTrainerClients = async (userId) => {
    return await trainerModel.getTrainerClients(userId);
};

export const fetchTrainerFitnessProgress = async (userId) => {
    return await trainerModel.getFitnessProgressByTrainerUserId(userId);
};

export const addFitnessProgress = async (userId, { client_id, height_cm, weight_kg }) => {
    if (!client_id || !height_cm || !weight_kg) {
        throw new ValidationError("Client, height, and weight are required.", 400);
    }

    const h = Number(height_cm);
    const w = Number(weight_kg);
    if (h <= 0 || w <= 0) {
        throw new ValidationError("Height and weight must be greater than zero.", 400);
    }

    const bmiVal = w / Math.pow(h / 100, 2);
    const bmi = Number(bmiVal.toFixed(1));

    let remarks = "Normal";
    if (bmi < 18.5) remarks = "Underweight";
    else if (bmi >= 25 && bmi < 30) remarks = "Overweight";
    else if (bmi >= 30) remarks = "Obese";

    const record = await trainerModel.createFitnessProgress(userId, {
        client_id,
        height_cm: h,
        weight_kg: w,
        bmi,
        remarks
    });

    if (!record) {
        throw new ValidationError("Trainer profile not found for this account.", 404);
    }

    return record;
};

export const removeFitnessProgress = async (progressId) => {
    const affected = await trainerModel.deleteFitnessProgress(progressId);
    if (!affected) {
        throw new ValidationError("Fitness progress record not found.", 404);
    }
    return "Fitness progress record deleted";
};

export const fetchClientFitnessProgress = async (userId) => {
    return await trainerModel.getFitnessProgressByClientUserId(userId);
};