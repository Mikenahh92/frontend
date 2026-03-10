import React, { useState, useEffect, useCallback } from "react";
import ReactDOM from "react-dom/client";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001";

function App() {
  const [lightState, setLightState] = useState({ isOn: false, source: "init" });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [healthStatus, setHealthStatus] = useState(null);

  const fetchLightState = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/light`);
      if (!res.ok) throw new Error("Failed to fetch state");
      const data = await res.json();
      setLightState(data);
      setError(null);
    } catch (err) {
      console.error("Error fetching light state:", err);
      setError("Failed to connect to server");
    }
  }, []);

  const fetchEvents = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/light/events`);
      if (!res.ok) throw new Error("Failed to fetch events");
      const data = await res.json();
      setEvents(data);
    } catch (err) {
      console.error("Error fetching events:", err);
    }
  }, []);

  useEffect(() => {
    fetchLightState();
    fetchEvents();
    // Poll for updates every 1 second
    const interval = setInterval(() => {
      fetchLightState();
      fetchEvents();
    }, 1000);
    return () => clearInterval(interval);
  }, [fetchLightState, fetchEvents]);

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((res) => res.json())
      .then((data) => setHealthStatus(data))
      .catch((err) => console.error("Failed to fetch health status:", err));
  }, []);

  const handleToggle = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/light/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Toggle failed");
      const data = await res.json();
      setLightState(data);
      await fetchEvents();
    } catch (err) {
      console.error("Error toggling light:", err);
      setError("Failed to toggle light. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleTimeString();
  };

  return (
    <main style={styles.container}>
      <h1 style={styles.title}>Arduino Light Dashboard</h1>

      {/* Simulation Mode Indicator */}
      {healthStatus && (
        <p style={styles.simulationIndicator}>
          {healthStatus.simulationMode
            ? "Simulation Mode"
            : "Connected to Hardware"}
        </p>
      )}

      {/* Light Status Indicator */}
      <section style={styles.statusSection}>
        <h2 style={styles.sectionTitle}>Light Status</h2>
        <div style={styles.statusIndicator}>
          <div
            style={{
              ...styles.lightCircle,
              backgroundColor: lightState.isOn ? "#22c55e" : "#ef4444",
            }}
            aria-label={lightState.isOn ? "Light is ON" : "Light is OFF"}
          />
          <span style={styles.statusText}>
            {lightState.isOn ? "ON" : "OFF"}
          </span>
        </div>
        <p style={styles.sourceText}>
          Source: <strong>{lightState.source}</strong>
        </p>
      </section>

      {/* Toggle Button */}
      <section style={styles.toggleSection}>
        <button
          onClick={handleToggle}
          disabled={loading}
          style={{
            ...styles.toggleButton,
            backgroundColor: loading ? "#9ca3af" : "#3b82f6",
            cursor: loading ? "not-allowed" : "pointer",
          }}
          aria-label="Toggle light"
        >
          {loading ? "Toggling..." : "Toggle Light"}
        </button>
        {error && <p style={styles.errorText}>{error}</p>}
      </section>

      {/* Recent Events */}
      <section style={styles.eventsSection}>
        <h2 style={styles.sectionTitle}>Recent Events</h2>
        {events.length === 0 ? (
          <p style={styles.noEventsText}>No events recorded yet.</p>
        ) : (
          <ul style={styles.eventsList}>
            {events.slice(0, 10).map((event, index) => (
              <li key={index} style={styles.eventItem}>
                <span style={styles.eventTime}>
                  {formatTimestamp(event.timestamp)}
                </span>
                <span
                  style={{
                    ...styles.eventState,
                    color: event.state === "ON" ? "#22c55e" : "#ef4444",
                  }}
                >
                  {event.state}
                </span>
                <span style={styles.eventSource}>{event.source}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

const styles = {
  container: {
    fontFamily: "system-ui, sans-serif",
    maxWidth: "600px",
    margin: "0 auto",
    padding: "24px",
  },
  title: {
    fontSize: "28px",
    fontWeight: "bold",
    marginBottom: "24px",
    textAlign: "center",
    color: "#1f2937",
  },
  simulationIndicator: {
    textAlign: "center",
    color: "#666",
    fontSize: "14px",
    marginBottom: "16px",
  },
  sectionTitle: {
    fontSize: "18px",
    fontWeight: "600",
    marginBottom: "12px",
    color: "#374151",
  },
  statusSection: {
    marginBottom: "32px",
    textAlign: "center",
  },
  statusIndicator: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    marginBottom: "8px",
  },
  lightCircle: {
    width: "48px",
    height: "48px",
    borderRadius: "50%",
    boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
  },
  statusText: {
    fontSize: "32px",
    fontWeight: "bold",
  },
  sourceText: {
    fontSize: "14px",
    color: "#6b7280",
  },
  toggleSection: {
    marginBottom: "32px",
    textAlign: "center",
  },
  toggleButton: {
    padding: "12px 32px",
    fontSize: "18px",
    fontWeight: "600",
    color: "white",
    border: "none",
    borderRadius: "8px",
    transition: "background-color 0.2s",
  },
  errorText: {
    marginTop: "12px",
    color: "#dc2626",
    fontSize: "14px",
  },
  eventsSection: {
    marginTop: "32px",
  },
  noEventsText: {
    color: "#6b7280",
    fontStyle: "italic",
  },
  eventsList: {
    listStyle: "none",
    padding: 0,
    margin: 0,
  },
  eventItem: {
    display: "flex",
    justifyContent: "space-between",
    padding: "8px 12px",
    borderBottom: "1px solid #e5e7eb",
  },
  eventTime: {
    fontSize: "14px",
    color: "#6b7280",
  },
  eventState: {
    fontWeight: "600",
  },
  eventSource: {
    fontSize: "14px",
    color: "#9ca3af",
  },
};

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
