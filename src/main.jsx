import React from "react";
import ReactDOM from "react-dom/client";

function App() {
  return (
    <main style={{ fontFamily: "sans-serif", padding: 24 }}>
      <h1>Arduino Light Dashboard</h1>
      <p>Frontend placeholder for showing whether the light is on.</p>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
