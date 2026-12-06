
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "../services/authService";

interface User {
  id: string;
  fullName: string;
  email: string;
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Retrieve the authenticated user from ASP.NET Core
  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const currentUser = await authService.getCurrentUser();

        if (!active) return;

        if (!currentUser) {
          navigate("/login", { replace: true });
          return;
        }

        setUser(currentUser);
      } catch {
        if (active) {
          setError("Unable to retrieve your account information.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, [navigate]);

  // Call the actual backend logout endpoint
  async function handleLogout() {
    setError("");
    setSubmitting(true);

    try {
      await authService.logout();
      setUser(null);
      navigate("/login", { replace: true });
    } catch {
      setError(
        "Logout could not be confirmed. Please check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <main className="dashboard">Loading your dashboard...</main>;
  }

  if (!user) {
    return (
      <main className="dashboard">
        {error && <div className="error-message">{error}</div>}
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <h1>User Dashboard</h1>

        <button onClick={handleLogout} disabled={submitting}>
          {submitting ? "Logging out..." : "Log Out"}
        </button>
      </header>

      <section className="dashboard-content">
        <h2>Welcome, {user.fullName}!</h2>

        <p>You have been successfully authenticated.</p>

        <p>Email address: {user.email}</p>

        <p>This is a protected area of the application.</p>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}
      </section>
    </main>
  );
}
