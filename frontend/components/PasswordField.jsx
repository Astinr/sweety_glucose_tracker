import React, { useState } from "react";
import { ShieldCheck, LockKeyhole, Eye, EyeOff } from "lucide-react";

export default function PasswordField({ signup, confirm = false }) {
  const [visible, toggle] = useState(false);
  const name = confirm ? "confirmPassword" : "password";
  const action =
    (visible ? "Hide " : "Show ") +
    (confirm ? "confirmation password" : "password");
  return (
    <div className="password-field">
      <label htmlFor={name}>
        {confirm ? (
          <ShieldCheck aria-hidden="true" />
        ) : (
          <LockKeyhole aria-hidden="true" />
        )}
        {confirm ? "Confirm password" : "Password"}
      </label>
      <div>
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={signup ? "new-password" : "current-password"}
          spellCheck={false}
          autoCapitalize="none"
          required
          minLength={confirm ? undefined : 8}
          placeholder={
            confirm
              ? "Re-enter your password"
              : signup
                ? "At least 8 characters"
                : "Enter your password"
          }
        />
        <button
          type="button"
          aria-label={action}
          title={action}
          aria-controls={name}
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
