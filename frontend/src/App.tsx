import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { GuestGuidePage } from './pages/GuestGuidePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { SuperadminPage } from './pages/SuperadminPage';

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Landing & Auth */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Public Guest Digital Guide PWA */}
            <Route path="/g/:slug" element={<GuestGuidePage />} />

            {/* Host / Tenant Admin Panel */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin', 'host', 'superadmin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Platform Superadmin Panel */}
            <Route
              path="/superadmin"
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperadminPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
