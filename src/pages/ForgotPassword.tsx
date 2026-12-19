import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { authService } from "../services/authService";
import AuthLayout from "../components/AuthLayout/AuthLayout";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await authService.forgotPassword(email);
      setMessage(response.title);
      setEmail("");
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter the email you registered with and we'll send you a link to set a new one."
      footer={
        <>
          Remembered it?
          <Link to="/login" className="ams-link">Back to sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="ams-auth-form">
        <div className="ams-field">
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            className="ams-input"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        {message && (
          <p className="ams-alert success" role="status">
            {message}
          </p>
        )}

        {error && (
          <p className="ams-alert error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="ams-primary" disabled={loading}>
          {loading ? "Sending..." : "Send reset link"}
        </button>
      </form>
    </AuthLayout>
  );
}
