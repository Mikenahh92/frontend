import React, { useState, useEffect, useCallback } from "react";
import ReactDOM from "react-dom/client";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001";

// Helper: compute relative time string
function getRelativeTime(isoString) {
  if (!isoString) return "unknown";
  const diffMs = Date.now() - new Date(isoString).getTime();
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 1) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ago`;
}

// Helper: determine if display should show stale treatment
function isStaleDisplay(connectionInfo, error) {
  if (error) return true; // backend unreachable
  if (!connectionInfo) return false; // no data yet, don't show stale
  if (connectionInfo.stale === true) return true;
  if (connectionInfo.status === "disconnected") return true;
  return false;
}

// Connection Badge Component
function ConnectionBadge({ connectionInfo, healthStatus, error }) {
  let dotColor, text, textColor, bgStyle;

  if (error) {
    // Backend unreachable
    dotColor = "#f59e0b";
    text = "Disconnected";
    textColor = "#f59e0b";
    bgStyle = { backgroundColor: "rgba(245, 158, 11, 0.1)" };
  } else if (connectionInfo) {
    const status = connectionInfo.status;
    if (status === "simulation") {
      dotColor = "#3b82f6";
      text = "Simulation";
      textColor = "#3b82f6";
      bgStyle = { backgroundColor: "rgba(59, 130, 246, 0.1)" };
    } else if (status === "connected" && !connectionInfo.stale) {
      dotColor = "#9ca3af";
      text = "Connected";
      textColor = "#9ca3af";
      bgStyle = { backgroundColor: "rgba(255, 255, 255, 0.05)" };
    } else if (status === "connected" && connectionInfo.stale) {
      dotColor = "#f59e0b";
      text = "Arduino Offline";
      textColor = "#f59e0b";
      bgStyle = { backgroundColor: "rgba(245, 158, 11, 0.1)" };
    } else {
      // disconnected
      dotColor = "#f59e0b";
      text = "Disconnected";
      textColor = "#f59e0b";
      bgStyle = { backgroundColor: "rgba(245, 158, 11, 0.1)" };
    }
  } else if (healthStatus) {
    // Fallback: use health status when connection object not available
    if (healthStatus.simulationMode) {
      dotColor = "#3b82f6";
      text = "Simulation";
      textColor = "#3b82f6";
      bgStyle = { backgroundColor: "rgba(59, 130, 246, 0.1)" };
    } else {
      dotColor = "#9ca3af";
      text = "Connected";
      textColor = "#9ca3af";
      bgStyle = { backgroundColor: "rgba(255, 255, 255, 0.05)" };
    }
  } else {
    // Loading state
    dotColor = "#6b7280";
    text = "Connecting...";
    textColor = "#6b7280";
    bgStyle = { backgroundColor: "rgba(255, 255, 255, 0.05)" };
  }

  return (
    <div
      style={{
        ...styles.connectionBadge,
        color: textColor,
        ...bgStyle,
      }}
      role="status"
      aria-label={`Connection status: ${text}`}
    >
      <span
        aria-hidden="true"
        style={{
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          backgroundColor: dotColor,
          display: "inline-block",
          animation: error ? "pulse 1.5s ease-in-out infinite" : "none",
        }}
      />
      {text}
    </div>
  );
}

function App() {
  const [lightState, setLightState] = useState({ isOn: false, source: "init" });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [healthStatus, setHealthStatus] = useState(null);
  const [connectionInfo, setConnectionInfo] = useState(null);
  const [bootNotification, setBootNotification] = useState(null);
  const [lastKnownBootAt, setLastKnownBootAt] = useState(null);

  const fetchLightState = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/light`);
      if (!res.ok) throw new Error("Failed to fetch state");
      const data = await res.json();
      setLightState(data);
      // Extract connection metadata from /api/light response
      if (data.connection) {
        setConnectionInfo(data.connection);
      }
      setError(null);
    } catch (err) {
      console.error("Error fetching light state:", err);
      setError("Failed to connect to server");
      setConnectionInfo(null);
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
    const fetchHealth = () => {
      fetch(`${API_BASE}/api/health`)
        .then((res) => res.json())
        .then((data) => {
          setHealthStatus(data);
          // Boot detection: show notification when firmwareBootAt changes
          if (data.firmwareBootDetected && data.firmwareBootAt && data.firmwareBootAt !== lastKnownBootAt) {
            setLastKnownBootAt(data.firmwareBootAt);
            setBootNotification("Device restarted");
            setTimeout(() => setBootNotification(null), 4000);
          }
        })
        .catch((err) => console.error("Failed to fetch health status:", err));
    };
    fetchHealth();
    // Poll health for boot detection
    const interval = setInterval(fetchHealth, 2000);
    return () => clearInterval(interval);
  }, [lastKnownBootAt]);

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

      {/* Connection State Badge */}
      <ConnectionBadge
        connectionInfo={connectionInfo}
        healthStatus={healthStatus}
        error={error}
      />

      {/* Boot Notification */}
      {bootNotification && (
        <div role="status" aria-live="polite" style={styles.bootNotification}>
          ℹ {bootNotification}
        </div>
      )}

      {/* Light Status Indicator */}
      <section style={styles.statusSection}>
        <h2 style={styles.sectionTitle}>Light Status</h2>
        <div style={styles.statusIndicator}>
          <div
            style={{
              ...styles.lightCircle,
              backgroundColor: lightState.isOn ? "#22c55e" : "#ef4444",
              opacity: isStaleDisplay(connectionInfo, error) ? 0.6 : 1,
              boxShadow: isStaleDisplay(connectionInfo, error)
                ? "0 0 0 3px rgba(245, 158, 11, 0.5)"
                : "0 2px 8px rgba(0,0,0,0.15)",
              transition: "opacity 200ms ease, box-shadow 200ms ease",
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

        {/* Stale Data Warning */}
        {isStaleDisplay(connectionInfo, error) && connectionInfo && (
          <div role="alert" style={styles.staleWarning}>
            ⚠ Data may be stale
            {connectionInfo.lastReadingAt && (
              <> — last updated {getRelativeTime(connectionInfo.lastReadingAt)}</>
            )}
          </div>
        )}

        {/* Last Update Timestamp (when connected and fresh) */}
        {connectionInfo && connectionInfo.lastReadingAt && !isStaleDisplay(connectionInfo, error) && (
          <p style={styles.lastUpdateText}>
            Last update: {getRelativeTime(connectionInfo.lastReadingAt)}
          </p>
        )}
      </section>

      {/* Toggle Button */}
      <section style={styles.toggleSection}>
        <button
          onClick={handleToggle}
          disabled={loading || isStaleDisplay(connectionInfo, error)}
          style={{
            ...styles.toggleButton,
            backgroundColor: loading ? "#9ca3af" : "#3b82f6",
            cursor: loading || isStaleDisplay(connectionInfo, error) ? "not-allowed" : "pointer",
            opacity: isStaleDisplay(connectionInfo, error) ? 0.5 : 1,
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
  connectionBadge: {
    fontSize: "0.75rem",
    fontWeight: 500,
    letterSpacing: "0.025em",
    textTransform: "uppercase",
    display: "inline-flex",
    alignItems: "center",
    gap: "0.375rem",
    padding: "0.25rem 0.625rem",
    borderRadius: "9999px",
    margin: "0 auto 16px",
  },
  bootNotification: {
    fontSize: "0.75rem",
    fontWeight: 400,
    color: "#9ca3af",
    textAlign: "center",
    marginTop: "0.5rem",
    marginBottom: "0.5rem",
    transition: "opacity 300ms ease",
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
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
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
  staleWarning: {
    fontSize: "0.75rem",
    fontWeight: 400,
    color: "#f59e0b",
    textAlign: "center",
    marginTop: "0.5rem",
    padding: "0.375rem 0.75rem",
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderRadius: "4px",
  },
  lastUpdateText: {
    fontSize: "0.75rem",
    color: "#9ca3af",
    marginTop: "0.25rem",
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
