import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";

import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import SetNewPassword from "./pages/SetNewPassword";
import Home from "./pages/Home/Home";
import Player from "./pages/Player/Player";
import PaymentCallback from "./pages/PaymentCallback";
import AdminVideos from "./pages/Admin/AdminVideos";
import Profile from "./pages/Profile/Profile";


function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Must match Frontend:ResetPasswordUrl in the API's appsettings.json */}
          <Route path="/reset-password" element={<SetNewPassword />} />

          {/* Protected routes (must be signed in) */}
          <Route element={<ProtectedRoute />}>
            {/* Landing page: free sample + locked videos until payment */}
            <Route path="/" element={<Home />} />

            {/* /player/sample is free; every other id needs payment (checked in Player) */}
            <Route path="/player/:id" element={<Player />} />

            {/* Must match Paystack:CallbackUrl in the API's appsettings.json */}
            <Route path="/payment/callback" element={<PaymentCallback />} />

            {/* Upload and manage your lesson videos (admins only, checked in the page and the API) */}
            <Route path="/admin" element={<AdminVideos />} />

            {/* The signed-in user's details, payments and watch history */}
            <Route path="/profile" element={<Profile />} />

            {/* Old protected page now goes to the landing page */}
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
