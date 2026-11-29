import { useState, useEffect, useCallback } from "react";
import ClientMembership from "../components/ClientMembership";
import ClientQrCode from "../components/ClientQrCode";
import TrainerAppointmentRequest from "../components/TrainerAppointmentRequest";
import ClientAppointments from "../components/ClientAppointments";
import ClientFitnessProgress from "../components/ClientFitnessProgress";
import ClientNotifications from "../components/ClientNotifications";

const ClientDashboard = ({ client, onLogout, onGoToChangePassword }) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [memberships, setMemberships] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [progress, setProgress] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const fetchAllClientData = useCallback(async () => {
    if (!client?.client_id) return;

    try {
      // 2.2.1 Display membership information
      const memRes = await fetch(
        `http://localhost:3000/client/membership/${client.client_id}`
      );
      if (memRes.ok) {
        const memJson = await memRes.json();
        setMemberships(memJson.message || []);
      } else {
        setMemberships([]);
      }

      // 2.2.2 Generate and display individual QR code
      const qrRes = await fetch(
        `http://localhost:3000/client/qr/${client.client_id}`
      );
      if (qrRes.ok) {
        const qrJson = await qrRes.json();
        setQrData(qrJson.message || null);
      }

      // 2.3.1 Display trainer availability
      const availRes = await fetch("http://localhost:3000/client/availability");
      if (availRes.ok) {
        const availJson = await availRes.json();
        setSlots(Array.isArray(availJson) ? availJson : []);
      }

      // 2.3.3 Display appointment status
      const apptRes = await fetch(
        `http://localhost:3000/client/appointments/${client.client_id}`
      );
      if (apptRes.ok) {
        const apptJson = await apptRes.json();
        setAppointments(Array.isArray(apptJson) ? apptJson : []);
      }

      // 2.4.1 Display fitness progress records
      const progRes = await fetch(
        `http://localhost:3000/client/progress/${client.client_id}`
      );
      if (progRes.ok) {
        const progJson = await progRes.json();
        setProgress(Array.isArray(progJson) ? progJson : []);
      }

      // 2.5.1 Implement client notifications
      if (client.user_id) {
        const notifRes = await fetch(
          `http://localhost:3000/client/notifications/${client.user_id}`
        );
        if (notifRes.ok) {
          const notifJson = await notifRes.json();
          setNotifications(Array.isArray(notifJson) ? notifJson : []);
        }
      }
    } catch (error) {
      console.error("Error loading client dashboard data:", error);
    }
  }, [client]);

  useEffect(() => {
    fetchAllClientData();
  }, [fetchAllClientData]);