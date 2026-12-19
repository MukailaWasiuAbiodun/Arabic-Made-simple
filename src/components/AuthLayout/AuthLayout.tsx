import { useEffect, type ReactNode } from "react";
import "./authLayout.css";
import logo from "../../assets/brand/ams-logo.svg";

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  // Small line under the form, e.g. "New here? Create an account".
  footer?: ReactNode;
}

const FEATURES = [
  { icon: "▶", text: "Short, clear video lessons" },
  { icon: "✦", text: "Grammar, vocabulary and semantics" },
  { icon: "◈", text: "Learn at your own pace, on any device" },
];

// Shared frame for Sign in, Register, Forgot password and Set new password.
// Desktop: brand panel on the left, form on the right.
// Phone: compact brand header on top, form below.
export default function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  // While an auth page is open, switch off page-wide centring/padding that the
  // project's global CSS may add to <body> and #root, so this layout fills the screen.
  useEffect(() => {
    document.body.classList.add("ams-auth-body");
    return () => document.body.classList.remove("ams-auth-body");
  }, []);

  return (
    <div className="ams-auth">
      {/* ---------- Brand panel ---------- */}
      <aside className="ams-auth-brand">
        <div className="ams-auth-pattern" aria-hidden="true" />
        <div className="ams-auth-brand-inner">
          <img src={logo} alt="Arabic Made Simple" className="ams-auth-logo" />

          <div className="ams-auth-brand-copy">
            <p className="ams-auth-eyebrow">Arabic Made Simple</p>
            <h2 className="ams-auth-headline">
              Learn Arabic,{" "}
              <br />
              the simple way.
            </h2>
            <p className="ams-auth-lede">
              Step-by-step lessons for non-native speakers, from your first letters to
              confident reading.
            </p>

            <ul className="ams-auth-features">
              {FEATURES.map((f) => (
                <li key={f.text}>
                  <span className="ams-auth-feature-icon" aria-hidden="true">{f.icon}</span>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>

          <p className="ams-auth-copyright">
            © {new Date().getFullYear()} Arabic Made Simple · Pynas Technologies LTD
          </p>
        </div>
      </aside>

      {/* ---------- Form panel ---------- */}
      <main className="ams-auth-main">
        <div className="ams-auth-card">
          <h1 className="ams-auth-title">{title}</h1>
          {subtitle && <p className="ams-auth-subtitle">{subtitle}</p>}

          {children}

          {footer && <div className="ams-auth-footer">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
