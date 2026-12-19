import { useState } from "react";

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete: "current-password" | "new-password";
  hint?: string;
  // Optional link shown at the right of the label (e.g. "Forgot password?").
  labelAction?: React.ReactNode;
}

// Password input with a Show / Hide button.
export default function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  hint,
  labelAction,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="ams-field">
      <div className="ams-field-row">
        <label htmlFor={id}>{label}</label>
        {labelAction}
      </div>

      <div className="ams-input-wrap">
        <input
          id={id}
          className="ams-input has-toggle"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-describedby={hint ? `${id}-hint` : undefined}
          required
        />
        <button
          type="button"
          className="ams-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>

      {hint && (
        <p id={`${id}-hint`} className="ams-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
