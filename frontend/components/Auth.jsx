import React, { useState } from "react";
import { UserRound, Mail } from "lucide-react";
import { api } from "../api.js";
import Brand from "./Brand.jsx";
import LoginBackground from "./LoginBackground.jsx";
import PasswordField from "./PasswordField.jsx";

export default function Auth() {
  const [signup, switchMode] = useState(false),
    [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    const { confirmPassword, ...credentials } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (signup && confirmPassword !== credentials.password) {
      e.currentTarget.elements.confirmPassword.focus();
      return fail("Passwords do not match. Please re-enter your password.");
    }
    try {
      const data = await api(
        signup ? "/register" : "/login",
        "POST",
        credentials,
      );
      Object.assign(sessionStorage, data);
      location.reload();
    } catch (err) {
      fail(err.message);
    }
  }
  return (
    <article>
      <LoginBackground />
      <form onSubmit={submit} onInput={() => fail("")}>
        <Brand />
        <div>
          <h1>{signup ? "Create account" : "Welcome back"}</h1>
          <p className="auth-tagline">
            Track your glucose. Spot patterns over time.
          </p>
        </div>
        {signup && (
          <div className="auth-field">
            <label htmlFor="full-name">
              <UserRound aria-hidden="true" />
              Full name
            </label>
            <input
              id="full-name"
              required
              name="name"
              autoComplete="name"
              placeholder="Enter your full name"
            />
          </div>
        )}
        <div className="auth-field">
          <label htmlFor="email">
            <Mail aria-hidden="true" />
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </div>
        <PasswordField key={signup ? "new" : "current"} signup={signup} />
        {signup && <PasswordField signup confirm />}
        <small role="alert">{error}</small>
        <button className="primary">
          {signup ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => {
            switchMode(!signup);
            fail("");
          }}
        >
          {signup ? "Already registered? Sign in" : "New here? Create account"}
        </button>
      </form>
    </article>
  );
}
