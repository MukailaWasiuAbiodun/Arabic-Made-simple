import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { authService } from "../services/authService";
import AuthLayout from "../components/AuthLayout/AuthLayout";
import PasswordField from "../components/AuthLayout/PasswordField";

// Opened from the link in the password reset email:
// /reset-password?email=...&token=...
export default function SetNewPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const email = searchParams.get("email") ?? "";
  const token = searchParams.get("token") ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (newPassword.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await authService.resetPassword(
        email,
        token,
        newPassword,
        confirmPassword
      );

      setMessage(response.title);
      setNewPassword("");
      setConfirmPassword("");

      // Send the user to sign in after a short pause.
      setTimeout(() => navigate("/login", { replace: true }), 3000);
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Password reset failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Link opened without email/token (e.g. typed manually).
  if (!email || !token) {
    return (
      <AuthLayout
        title="This link isn't valid"
        subtitle="The password reset link is incomplete or has expired."
        footer={
          <Link to="/login" className="ams-link">Back to sign in</Link>
        }
      >
        <Link to="/forgot-password" className="ams-primary ams-primary-link">
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle={`Choose a new password for ${email}.`}
      footer={
        <>
          Changed your mind?
          <Link to="/login" className="ams-link">Back to sign in</Link>
        </>
      }
    >
      {message ? (
        <div className="ams-auth-form">
          <p className="ams-alert success" role="status">
            {message} Taking you to sign in...
          </p>
          <Link to="/login" className="ams-primary ams-primary-link">
            Sign in now
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="ams-auth-form">
          <PasswordField
            id="newPassword"
            label="New password"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="Create a new password"
            autoComplete="new-password"
            hint="At least 12 characters, with a capital letter, a number and a symbol."
          />

          <PasswordField
            id="confirmPassword"
            label="Confirm new password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Type it again"
            autoComplete="new-password"
          />

          {error && (
            <p className="ams-alert error" role="alert">
              {error}{" "}
              <Link to="/forgot-password" className="ams-link">Request a new link</Link>
            </p>
          )}

          <button type="submit" className="ams-primary" disabled={loading}>
            {loading ? "Saving..." : "Save new password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
