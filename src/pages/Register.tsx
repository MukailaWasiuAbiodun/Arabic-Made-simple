import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import SocialLogin from "../components/SocialLogin/SocialLogin";
import AuthLayout from "../components/AuthLayout/AuthLayout";
import PasswordField from "../components/AuthLayout/PasswordField";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    setLoading(true);

    try {
      await register(fullName, email, password);
      navigate("/", { replace: true });
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start learning Arabic today. Your first lesson is free."
      footer={
        <>
          Already have an account?
          <Link to="/login" className="ams-link">Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="ams-auth-form">
        <div className="ams-field">
          <label htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            className="ams-input"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            required
          />
        </div>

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

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          placeholder="Create a password"
          autoComplete="new-password"
          hint="At least 12 characters, with a capital letter, a number and a symbol."
        />

        <PasswordField
          id="confirmPassword"
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Type it again"
          autoComplete="new-password"
        />

        {error && (
          <p className="ams-alert error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="ams-primary" disabled={loading}>
          {loading ? "Creating your account..." : "Create account"}
        </button>
      </form>

      {/* Continue with Google / Sign in with Apple */}
      <SocialLogin />
    </AuthLayout>
  );
}
