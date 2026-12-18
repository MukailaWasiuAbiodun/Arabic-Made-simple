import { useEffect, useState } from "react";

import { authService, type PaymentInfo } from "../services/authService";

// Loads the price and starts a Paystack checkout for lifetime access.
export function useUnlockPayment() {
  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    authService
      .getPaymentInfo()
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch((err) => console.error("Could not load payment info:", err));

    return () => {
      active = false;
    };
  }, []);

  async function startPayment() {
    if (starting) return;

    setError("");
    setStarting(true);

    try {
      const { authorizationUrl } = await authService.initializePayment();

      // Leave the app for Paystack's checkout page. Paystack sends the
      // customer back to /payment/callback when they're done.
      window.location.assign(authorizationUrl);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not start the payment. Please try again."
      );
      setStarting(false);
    }
  }

  const priceLabel = info
    ? `₦${info.priceNaira.toLocaleString("en-NG")}`
    : "";

  return { info, priceLabel, startPayment, starting, error };
}
