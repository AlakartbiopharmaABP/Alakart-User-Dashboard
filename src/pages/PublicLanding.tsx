import { Link } from "react-router-dom";

export default function PublicLanding() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        padding: 24,
        background: "#f7f9f4",
      }}
    >
      <Link
        to="/login"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: 140,
          minHeight: 48,
          padding: "12px 24px",
          borderRadius: 8,
          background: "#1b6844",
          color: "#fff",
          fontWeight: 600,
          textDecoration: "none",
        }}
      >
        Login
      </Link>
      <Link
        to="/register"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: 140,
          minHeight: 48,
          padding: "12px 24px",
          border: "1px solid #1b6844",
          borderRadius: 8,
          background: "#fff",
          color: "#1b6844",
          fontWeight: 600,
          textDecoration: "none",
        }}
      >
        Registration
      </Link>
    </main>
  );
}
