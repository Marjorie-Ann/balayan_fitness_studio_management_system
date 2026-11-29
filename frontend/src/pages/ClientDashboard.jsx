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