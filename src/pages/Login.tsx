import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import SocialLogin from "../components/SocialLogin/SocialLogin";
import AuthLayout from "../components/AuthLayout/AuthLayout";
import PasswordField from "../components/AuthLayout/PasswordField";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/", { replace: true });
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue your Arabic lessons."
      footer={
        <>
          New to Arabic Made Simple?
          <Link to="/register" className="ams-link">Create an account</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="ams-auth-form" noValidate={false}>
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
          placeholder="Enter your password"
          autoComplete="current-password"
          labelAction={
            <Link to="/forgot-password" className="ams-link">
              Forgot password?
            </Link>
          }
        />

        {error && (
          <p className="ams-alert error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="ams-primary" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      {/* Continue with Google / Sign in with Apple */}
      <SocialLogin />
    </AuthLayout>
  );
}
