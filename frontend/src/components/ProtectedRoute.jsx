import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user } = useAuth();
  if (user === null) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-nx-bg text-nx-muted nx-mono text-sm">
        <span className="animate-pulse">Inicializando terminal...</span>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
