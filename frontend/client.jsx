import React from "react";
import { LogOut } from "lucide-react";
import { api, logout } from "./api.js";
import Brand from "./components/Brand.jsx";
import Auth from "./components/Auth.jsx";
import DoctorDashboard from "./components/DoctorDashboard.jsx";
import Dashboard from "./components/Dashboard.jsx";
import { createRoot } from "react-dom/client";
import "./style.css";

createRoot(document.getElementById("root")).render(
  sessionStorage.token ? (
    <>
      <header>
        <div className="row">
          <Brand />
          <div className="row">
            <b>{sessionStorage.name}</b>
            <button onClick={() => api("/logout", "POST").finally(logout)}>
              <LogOut />
              Sign out
            </button>
          </div>
        </div>
      </header>
      {sessionStorage.role === "doctor" ? <DoctorDashboard /> : <Dashboard />}
    </>
  ) : (
    <Auth />
  ),
);
