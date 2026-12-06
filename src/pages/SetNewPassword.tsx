import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { authService } from "../services/authService";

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

      // Send the user to login after a short pause.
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
      <main className="auth-container">
        <section className="auth-card">
          <h1>Invalid Link</h1>
          <p>
            This password reset link is incomplete or invalid. Please
            request a new one.
          </p>
          <p>
            <Link to="/forgot-password">Request a new link</Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-container">
      <section className="auth-card">
        <h1>Set New Password</h1>
        <p>Choose a new password for {email}.</p>

        {message ? (
          <>
            <div className="success-message" role="status">
              {message}
            </div>
            <p>
              Redirecting to login...{" "}
              <Link to="/login">Go now</Link>
            </p>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div>
              <label htmlFor="newPassword">New Password</label>
              <input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 12 characters, with a capital letter, number, and special character"
                required
              />
            </div>

            <div>
              <label htmlFor="confirmPassword">
                Confirm New Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your new password"
                required
              />
            </div>

            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Set New Password"}
            </button>

            {error && (
              <p>
                Link expired?{" "}
                <Link to="/forgot-password">Request a new one</Link>
              </p>
            )}
          </form>
        )}
      </section>
    </main>
  );
}
