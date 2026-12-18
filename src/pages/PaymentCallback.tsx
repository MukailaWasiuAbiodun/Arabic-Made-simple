import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { authService } from "../services/authService";
import { useAuth } from "../context/AuthContext";

type State = "checking" | "success" | "pending" | "failed" | "review" | "error";

// Paystack sends the customer here after checkout:
// /payment/callback?reference=AMS-...&trxref=AMS-...
export default function PaymentCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const reference = searchParams.get("reference") ?? searchParams.get("trxref") ?? "";

  const [state, setState] = useState<State>(reference ? "checking" : "error");
  const [message, setMessage] = useState(
    reference ? "" : "No payment reference was found in the link."
  );

  useEffect(() => {
    if (!reference) return;

    let active = true;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function check() {
      try {
        const result = await authService.confirmPayment(reference);
        if (!active) return;

        if (result.status === "Paid" && result.hasFullAccess) {
          await refreshUser();
          if (!active) return;
          setState("success");
          timer = setTimeout(() => navigate("/", { replace: true }), 2500);
          return;
        }

        if (result.status === "Pending") {
          // Paystack can take a few seconds to settle. Check again.
          attempts++;
          if (attempts < 6) {
            setState("checking");
            timer = setTimeout(check, 3000);
          } else {
            setState("pending");
          }
          return;
        }

        setState(result.status === "NeedsReview" ? "review" : "failed");
      } catch (err) {
        if (!active) return;
        setState("error");
        setMessage(
          err instanceof Error ? err.message : "Could not confirm the payment."
        );
      }
    }

    check();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  return (
    <main className="auth-container">
      <section className="auth-card">
        {state === "checking" && (
          <>
            <h1>Confirming payment...</h1>
            <p>Please wait while we confirm your payment with Paystack.</p>
          </>
        )}

        {state === "success" && (
          <>
            <h1>Payment successful 🎉</h1>
            <div className="success-message" role="status">
              All videos are now unlocked. Taking you to your lessons...
            </div>
            <p>
              <Link to="/">Go now</Link>
            </p>
          </>
        )}

        {state === "pending" && (
          <>
            <h1>Payment still processing</h1>
            <p>
              Paystack hasn't confirmed your payment yet. If you were charged, your
              videos will unlock automatically within a few minutes.
            </p>
            <p>
              <Link to="/">Back to home</Link>
            </p>
          </>
        )}

        {state === "failed" && (
          <>
            <h1>Payment not completed</h1>
            <div className="error-message" role="alert">
              The payment failed or was cancelled. You have not been charged.
            </div>
            <p>
              <Link to="/">Back to home and try again</Link>
            </p>
          </>
        )}

        {state === "review" && (
          <>
            <h1>Payment needs review</h1>
            <p>
              We received your payment but the amount didn't match. Please contact
              support with reference <strong>{reference}</strong>.
            </p>
            <p>
              <Link to="/">Back to home</Link>
            </p>
          </>
        )}

        {state === "error" && (
          <>
            <h1>Something went wrong</h1>
            <div className="error-message" role="alert">
              {message}
            </div>
            <p>
              <Link to="/">Back to home</Link>
            </p>
          </>
        )}
      </section>
    </main>
  );
}
