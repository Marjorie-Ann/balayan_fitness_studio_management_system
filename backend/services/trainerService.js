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

    if (trainer.account_status !== 'Active') {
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

    if (trainer.account_status !== 'Active') {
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