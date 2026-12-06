import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { authService } from "../services/authService";


const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const currentUser = await authService.getCurrentUser();

        if (active) {
          setUser(currentUser);
        }
      } catch (error) {
        console.error("Session verification failed:", error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  async function login(email, password) {
    await authService.login(email, password);

    const currentUser = await authService.getCurrentUser();

    if (!currentUser) {
      throw new Error("The authenticated session could not be verified.");
    }

    setUser(currentUser);
    return currentUser;
  }

  async function register(fullName, email, password) {
    await authService.register(fullName, email, password);

    const currentUser = await authService.getCurrentUser();

    if (!currentUser) {
      throw new Error("Your account was created, but the session could not be verified. Please log in.");
    }

    setUser(currentUser);
    return currentUser;
  }

  async function logout() {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}

