import {
  BrowserRouter,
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
import HospitalUser from "./pages/HospitalUser";
import Profile from "./pages/Profile";
import DoshaAssessment from "./pages/DoshaAssessment";
import PrivacyData from "./pages/PrivacyData";
import HelpFAQ from "./pages/HelpFAQ";
import ContactUs from "./pages/ContactUs";
import PublicLanding from "./pages/PublicLanding";

function RootRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <ProtectedRoute>
        <Home />
      </ProtectedRoute>
    );
  }

  return isAuthenticated ? <Home /> : <PublicLanding />;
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
                <DoshaAssessment />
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
                <SitaChat
                  onClose={() => window.history.back()}
                  userId=""
                />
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