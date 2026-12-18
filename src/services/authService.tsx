const API_URL: string =
  import.meta.env.VITE_API_URL || "https://localhost:7088";

interface ApiError {
  detail?: string;
  title?: string;
  errors?: Record<string, string[]>;
}

interface CsrfResponse {
  requestToken: string;
}

interface UserResponse {
  id: string;
  fullName: string;
  email: string;
  hasFullAccess: boolean;
  isAdmin: boolean;
}

interface MessageResponse {
  title: string;
}

export interface PaymentInfo {
  hasFullAccess: boolean;
  priceNaira: number;
  productName: string;
}

interface InitializePaymentResponse {
  reference: string;
  authorizationUrl: string;
}

export interface ConfirmPaymentResponse {
  reference: string;
  status: "Pending" | "Paid" | "Failed" | "NeedsReview";
  amountNaira: number;
  paidAtUtc: string | null;
  hasFullAccess: boolean;
}

async function getErrorMessage(
  response: Response
): Promise<string> {
  // The forgot/reset password endpoints are rate limited and
  // return 429 with no body when the limit is hit.
  if (response.status === 429) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }

  const data: ApiError = await response.json().catch(() => ({}));

  if (data.errors) {
    return Object.values(data.errors).flat().join(" ");
  }

  return data.detail || data.title || "The request failed.";
}

async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API_URL}/api/auth/csrf`, {
    method: "GET",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(
      "Unable to retrieve CSRF token. Check your API URL."
    );
  }

  const data: CsrfResponse = await response.json();

  return data.requestToken;
}

// Sends a POST/PUT/DELETE with the login cookie and a CSRF token.
export async function sendProtectedRequest<T = unknown>(
  method: "POST" | "PUT" | "DELETE",
  endpoint: string,
  body?: unknown
): Promise<T> {
  const csrfToken = await getCsrfToken();

  const response = await fetch(`${API_URL}${endpoint}`, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-TOKEN": csrfToken,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  if (response.status === 204) {
    return null as T;
  }

  return response.json();
}

async function postProtectedRequest<T = unknown>(
  endpoint: string,
  body?: unknown
): Promise<T> {
  return sendProtectedRequest<T>("POST", endpoint, body);
}

// Sends a GET with the login cookie.
export async function getJson<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: "GET",
    credentials: "include",
  });

  if (!response.ok) {
    throw new ApiRequestError(await getErrorMessage(response), response.status);
  }

  return response.json();
}

// An error that remembers the HTTP status (e.g. 403 = locked video).
export class ApiRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const authService = {
  async register(
    fullName: string,
    email: string,
    password: string
  ): Promise<UserResponse> {
    return postProtectedRequest<UserResponse>(
      "/api/auth/register",
      {
        fullName,
        email,
        password,
      }
    );
  },

  async login(
    email: string,
    password: string
  ): Promise<UserResponse> {
    return postProtectedRequest<UserResponse>(
      "/api/auth/login",
      {
        email,
        password,
      }
    );
  },

  async forgotPassword(email: string): Promise<MessageResponse> {
    return postProtectedRequest<MessageResponse>(
      "/api/auth/forgot-password",
      { email }
    );
  },

  async resetPassword(
    email: string,
    token: string,
    newPassword: string,
    confirmPassword: string
  ): Promise<MessageResponse> {
    return postProtectedRequest<MessageResponse>(
      "/api/auth/reset-password",
      {
        email,
        token,
        newPassword,
        confirmPassword,
      }
    );
  },

  // ---------- Payments (one-time lifetime access) ----------

  async getPaymentInfo(): Promise<PaymentInfo> {
    const response = await fetch(`${API_URL}/api/payments/info`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(await getErrorMessage(response));
    }

    return response.json();
  },

  async initializePayment(): Promise<InitializePaymentResponse> {
    return postProtectedRequest<InitializePaymentResponse>(
      "/api/payments/initialize"
    );
  },

  async confirmPayment(reference: string): Promise<ConfirmPaymentResponse> {
    return postProtectedRequest<ConfirmPaymentResponse>(
      `/api/payments/${encodeURIComponent(reference)}/confirm`
    );
  },

  async getCurrentUser(): Promise<UserResponse | null> {
    const response = await fetch(`${API_URL}/api/auth/me`, {
      method: "GET",
      credentials: "include",
    });

    if (response.status === 401) {
      return null;
    }

    if (!response.ok) {
      throw new Error(
        `Session verification failed: HTTP ${response.status}`
      );
    }

    return response.json();
  },

  // "Continue with Google" / "Sign in with Apple": sends the provider's ID token to the API.
  async externalLogin(
    provider: "google" | "apple",
    idToken: string,
    fullName?: string
  ): Promise<UserResponse> {
    return postProtectedRequest<UserResponse>("/api/auth/external", {
      provider,
      idToken,
      fullName,
    });
  },

  async logout(): Promise<unknown> {
    return postProtectedRequest("/api/auth/logout");
  },
};
