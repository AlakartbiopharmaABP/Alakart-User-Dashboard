import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../context/AuthContext";

function AuthLoadingScreen() {
  return (
    <div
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
      <p>Checking your session...</p>
      <style>{`
        @keyframes abp-auth-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

type GuardProps = {
  children: ReactNode;
};

export function ProtectedRoute({ children }: GuardProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  return children;
}

export function PublicOnlyRoute({ children }: GuardProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)
    ?.from?.pathname;

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (isAuthenticated) {
    const destination =
      from && from !== "/login" ? from : "/";
    return <Navigate to={destination} replace />;
  }

  return children;
}
