import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./socialLogin.css";
import { useAuth } from "../../context/AuthContext";

// Public client IDs from my-app/.env (see .env.example). A button only shows
// when its ID is set, so Apple stays hidden until you've set it up.
const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const APPLE_CLIENT_ID: string = import.meta.env.VITE_APPLE_CLIENT_ID || "";
const APPLE_REDIRECT_URI: string = import.meta.env.VITE_APPLE_REDIRECT_URI || "";

// ---------- Minimal typings for the two scripts we load ----------

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        ux_mode?: "popup" | "redirect";
      }): void;
      renderButton(
        parent: HTMLElement,
        options: {
          theme?: "outline" | "filled_blue" | "filled_black";
          size?: "large" | "medium" | "small";
          text?: "signin_with" | "signup_with" | "continue_with";
          shape?: "rectangular" | "pill";
          width?: number;
        }
      ): void;
    };
  };
}

interface AppleSignInResponse {
  authorization: { id_token: string; code: string };
  user?: { name?: { firstName?: string; lastName?: string }; email?: string };
}

interface AppleIdentity {
  auth: {
    init(options: {
      clientId: string;
      scope: string;
      redirectURI: string;
      usePopup: boolean;
    }): void;
    signIn(): Promise<AppleSignInResponse>;
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
    AppleID?: AppleIdentity;
  }
}

// Loads a script tag once and resolves when it's ready.
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") resolve();
      else existing.addEventListener("load", () => resolve());
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(script);
  });
}

export default function SocialLogin() {
  const { loginWithProvider } = useAuth();
  const navigate = useNavigate();

  const googleButtonRef = useRef<HTMLDivElement>(null);
  const [appleReady, setAppleReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function finishSignIn(
    provider: "google" | "apple",
    idToken: string,
    fullName?: string
  ) {
    setError("");
    setBusy(true);
    try {
      await loginWithProvider(provider, idToken, fullName);
      navigate("/", { replace: true });
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // ----- Google -----
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let active = true;

    loadScript("https://accounts.google.com/gsi/client")
      .then(() => {
        if (!active || !window.google || !googleButtonRef.current) return;

        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          ux_mode: "popup",
          callback: (response) => finishSignIn("google", response.credential),
        });

        googleButtonRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: "filled_black",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          width: 300,
        });
      })
      .catch((err) => {
        console.error(err);
        if (active) setError("Google sign-in could not load. Check your connection.");
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- Apple -----
  useEffect(() => {
    if (!APPLE_CLIENT_ID || !APPLE_REDIRECT_URI) return;
    let active = true;

    loadScript(
      "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js"
    )
      .then(() => {
        if (!active || !window.AppleID) return;

        window.AppleID.auth.init({
          clientId: APPLE_CLIENT_ID,
          scope: "name email",
          redirectURI: APPLE_REDIRECT_URI,
          usePopup: true,
        });
        setAppleReady(true);
      })
      .catch((err) => {
        console.error(err);
        if (active) setError("Apple sign-in could not load. Check your connection.");
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleApple() {
    if (!window.AppleID) return;
    setError("");

    try {
      const response = await window.AppleID.auth.signIn();

      // Apple only sends the name the very first time someone signs in.
      const first = response.user?.name?.firstName ?? "";
      const last = response.user?.name?.lastName ?? "";
      const fullName = `${first} ${last}`.trim() || undefined;

      await finishSignIn("apple", response.authorization.id_token, fullName);
    } catch (err) {
      // Closing the Apple popup is not an error worth showing.
      const code = (err as { error?: string } | null)?.error;
      if (code === "popup_closed_by_user" || code === "user_cancelled_authorize") return;

      console.error(err);
      setError("Apple sign-in failed. Please try again.");
    }
  }

  if (!GOOGLE_CLIENT_ID && !APPLE_CLIENT_ID) {
    return null; // nothing configured yet
  }

  return (
    <div className="social-login">
      <div className="social-divider">
        <span>or</span>
      </div>

      {GOOGLE_CLIENT_ID && <div className="google-button" ref={googleButtonRef} />}

      {APPLE_CLIENT_ID && APPLE_REDIRECT_URI && (
        <button
          type="button"
          className="apple-button"
          onClick={handleApple}
          disabled={!appleReady || busy}
        >
          <svg viewBox="0 0 17 20" aria-hidden="true">
            <path
              fill="currentColor"
              d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8 1.5 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"
            />
          </svg>
          Sign in with Apple
        </button>
      )}

      {busy && <p className="social-status">Signing you in...</p>}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
