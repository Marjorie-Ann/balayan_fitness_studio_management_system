import * as clientController from '../controller/clientController.js';
import express from 'express';

const clientRoutes = express.Router();

// 2.1.1 Implement client login and logout
clientRoutes.post('/login', clientController.login);
clientRoutes.post('/logout', clientController.logout);

// 2.1.2 Implement change password
clientRoutes.put('/change-password', clientController.changePassword);

// 2.2.1 Membership information
clientRoutes.get('/membership/:clientId', clientController.getMembership);

// 2.2.2 Individual QR code
clientRoutes.get('/qr/:clientId', clientController.getQrCode);

// 2.3.1 Trainer availability
clientRoutes.get('/availability', clientController.getTrainerAvailability);
clientRoutes.get('/availability/:clientId', clientController.getTrainerAvailability);

// 2.3.2 Appointment request
clientRoutes.post('/appointments', clientController.requestAppointment);

// 2.3.3 Appointment status, schedule change request, and cancellation
clientRoutes.get('/appointments/:clientId', clientController.getAppointments);
clientRoutes.put('/appointments/change/:appointmentId', clientController.requestScheduleChange);
clientRoutes.put('/appointments/cancel/:appointmentId', clientController.cancelAppointment);

// 2.4.1 Fitness progress records
clientRoutes.get('/progress/:clientId', clientController.getFitnessProgress);

// 2.5.1 Client notifications
clientRoutes.get('/notifications/:userId', clientController.getNotifications);
clientRoutes.put('/notifications/read/:notificationId', clientController.markAsRead);

export default clientRoutes;