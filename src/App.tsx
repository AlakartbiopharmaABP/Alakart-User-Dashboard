import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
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
import Clinics from "./pages/Clinics";
import ManageReminders from "./pages/ManageReminders";
import SitaChat from "./pages/SitaChat";
import Labs from "./pages/Labs";
import VerifyEmail from "./pages/VerifyEmail";
import HospitalUser from "./pages/HospitalUser";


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
            element={
              <ProtectedRoute>
                <Home />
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