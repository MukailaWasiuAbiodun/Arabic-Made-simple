import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { authService } from "../services/authService";

export interface User {
  id: string;
  fullName: string;
  email: string;
  // true once a Paystack payment has been confirmed
  hasFullAccess: boolean;
  // true for emails listed under "Admin:Emails" in the API's appsettings.json
  isAdmin: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithProvider: (
    provider: "google" | "apple",
    idToken: string,
    fullName?: string
  ) => Promise<void>;
  register: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Re-reads the user (including hasFullAccess) from the API.
  async function refreshUser() {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    let active = true;

    async function initializeAuth() {
      try {
        const currentUser = await authService.getCurrentUser();

        if (active) {
          setUser(currentUser);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initializeAuth();

    return () => {
      active = false;
    };
  }, []);

  // Google / Apple sign-in (creates the account on first use).
  async function loginWithProvider(
    provider: "google" | "apple",
    idToken: string,
    fullName?: string
  ) {
    const authenticatedUser = await authService.externalLogin(provider, idToken, fullName);
    setUser(authenticatedUser);
  }

  async function login(email: string, password: string) {
    const authenticatedUser = await authService.login(email, password);
    setUser(authenticatedUser);
  }

  async function register(
    fullName: string,
    email: string,
    password: string
  ) {
    const registeredUser = await authService.register(
      fullName,
      email,
      password
    );

    setUser(registeredUser);
  }

  async function logout() {
    await authService.logout();
    setUser(null);
  }

  const value: AuthContextType = {
    user,
    loading,
    isAuthenticated: user !== null,
    login,
    loginWithProvider,
    register,
    logout,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within an AuthProvider"
    );
  }

  return context;
}
