import {
  BrowserRouter,
  Navigate,
  Routes,
  Route,
} from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";
import {
  ProtectedRoute,
  PublicOnlyRoute,
} from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import BreatheBetter from "./pages/BreatheBetter";
import Vault from "./pages/Vault";
import Shop from "./pages/Shop";
import ShopProductDetails from "./pages/ShopProductDetails";
import Clinics from "./pages/Clinics";
import ManageReminders from "./pages/ManageReminders";
import SitaChat from "./pages/SitaChat";
import Labs from "./pages/Labs";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPasswordScreen from "./pages/ForgotPasswordScreen";
import OTPVerifyScreen from "./pages/OTPVerifyScreen";
import ResetPasswordScreen from "./pages/ResetPasswordScreen";
import HospitalUser from "./pages/HospitalUser";
import Profile from "./pages/Profile";
import DoshaAssessment from "./pages/DoshaAssessment";
import OnboardingScreen from "./pages/OnboardingScreen";
import PrivacyData from "./pages/PrivacyData";
import HelpFAQ from "./pages/HelpFAQ";
import ContactUs from "./pages/ContactUs";
import Pharmacy from "./pages/Pharmacy";

function RootRoute() {
  const {
    isAuthenticated,
    isLoading,
    doshaAssessmentStatus,
    doshaAssessmentError,
    retryDoshaAssessmentStatus,
  } = useAuth();

  if (isLoading) {
    return (
      <ProtectedRoute>
        <Home />
      </ProtectedRoute>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (
    doshaAssessmentStatus === "idle" ||
    doshaAssessmentStatus === "loading"
  ) {
    return <DoshaStatusScreen />;
  }

  if (doshaAssessmentStatus === "error") {
    return (
      <DoshaStatusScreen
        error={doshaAssessmentError}
        onRetry={retryDoshaAssessmentStatus}
      />
    );
  }

  return doshaAssessmentStatus === "completed" ? (
    <Home />
  ) : (
    <Navigate
      to="/onboarding"
      replace
    />
  );
}

function DoshaAssessmentRoute() {
  const {
    doshaAssessmentStatus,
    doshaAssessmentError,
    retryDoshaAssessmentStatus,
  } = useAuth();

  if (
    doshaAssessmentStatus === "idle" ||
    doshaAssessmentStatus === "loading"
  ) {
    return <DoshaStatusScreen />;
  }

  if (doshaAssessmentStatus === "error") {
    return (
      <DoshaStatusScreen
        error={doshaAssessmentError}
        onRetry={retryDoshaAssessmentStatus}
      />
    );
  }

  if (doshaAssessmentStatus === "completed") {
    return <Navigate to="/" replace />;
  }

  return <DoshaAssessment />;
}

function DoshaStatusScreen({
  error,
  onRetry,
}: {
  error?: string;
  onRetry?: () => void;
}) {
  return (
    <main
      role={error ? undefined : "status"}
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: 12,
        color: "var(--alakart-primary-green)",
        background: "#f7f9f4",
        padding: 24,
        textAlign: "center",
      }}
    >
      {error ? (
        <>
          <p role="alert">
            Unable to verify your Dosha assessment: {error}
          </p>
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        </>
      ) : (
        <>
          <div
            style={{
              width: 34,
              height: 34,
              border: "3px solid #dce9df",
              borderTopColor: "var(--alakart-primary-green)",
              borderRadius: "50%",
              animation: "abp-auth-spin .8s linear infinite",
            }}
          />
          <p>Checking your Dosha assessment...</p>
          <style>{`
            @keyframes abp-auth-spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </>
      )}
    </main>
  );
}

function SitaChatRoute() {
  const { user } = useAuth();
  return (
    <SitaChat
      onClose={() => window.history.back()}
      userId={user?.id ?? ""}
    />
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <Register />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/verify-email"
            element={
              <VerifyEmail />
            }
          />
          <Route
            path="/forgot-password"
            element={<ForgotPasswordScreen />}
          />
          <Route
            path="/verify-reset-otp"
            element={<OTPVerifyScreen />}
          />
          <Route
            path="/reset-password"
            element={<ResetPasswordScreen />}
          />
          <Route
            path="/"
            element={<RootRoute />}
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dosha-assessment"
            element={
              <ProtectedRoute>
                <DoshaAssessmentRoute />
              </ProtectedRoute>
            }
          />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute>
                <OnboardingScreen />
              </ProtectedRoute>
            }
          />
          <Route
            path="/privacy-data"
            element={
              <ProtectedRoute>
                <PrivacyData />
              </ProtectedRoute>
            }
          />
          <Route
            path="/help-faq"
            element={
              <ProtectedRoute>
                <HelpFAQ />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contact-us"
            element={
              <ProtectedRoute>
                <ContactUs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/breathe-better"
            element={
              <ProtectedRoute>
                <BreatheBetter />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vault"
            element={
              <ProtectedRoute>
                <Vault />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shop"
            element={
              <ProtectedRoute>
                <Shop />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pharmacy/:pharmacyId?/:view?"
            element={
              <ProtectedRoute>
                <Pharmacy />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shop/product/:productId"
            element={
              <ProtectedRoute>
                <ShopProductDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/clinics"
            element={
              <ProtectedRoute>
                <Clinics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/clinics/hospitals/*"
            element={
              <ProtectedRoute>
                <HospitalUser />
              </ProtectedRoute>
            }
          />
          <Route
            path="/clinics/labs/*"
            element={
              <ProtectedRoute>
                <Labs />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reminders"
            element={
              <ProtectedRoute>
                <ManageReminders />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sita"
            element={
              <ProtectedRoute>
                <SitaChatRoute />
              </ProtectedRoute>
            }
          />
          <Route
            path="/labs"
            element={
              <ProtectedRoute>
                <Labs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hospitals"
            element={
              <ProtectedRoute>
                <HospitalUser />
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;