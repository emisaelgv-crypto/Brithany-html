import "@/index.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import TopBar from "@/components/TopBar";
import BottomNav from "@/components/BottomNav";
import Dashboard from "@/pages/Dashboard";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import EducationList from "@/pages/EducationList";
import EducationDetail from "@/pages/EducationDetail";
import Backtesting from "@/pages/Backtesting";
import Journal from "@/pages/Journal";
import Alerts from "@/pages/Alerts";
import Admin from "@/pages/Admin";

function Shell({ children }) {
  return (
    <div className="h-screen w-screen flex flex-col bg-nx-bg text-nx-text overflow-hidden">
      <TopBar />
      {children}
      <BottomNav />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Shell>
                  <Dashboard />
                </Shell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/educacion"
            element={
              <ProtectedRoute>
                <Shell>
                  <EducationList />
                </Shell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/educacion/:id"
            element={
              <ProtectedRoute>
                <Shell>
                  <EducationDetail />
                </Shell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/backtesting"
            element={
              <ProtectedRoute>
                <Shell>
                  <Backtesting />
                </Shell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/diario"
            element={
              <ProtectedRoute>
                <Shell>
                  <Journal />
                </Shell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/alerts"
            element={
              <ProtectedRoute>
                <Shell>
                  <Alerts />
                </Shell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <Shell>
                  <Admin />
                </Shell>
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
