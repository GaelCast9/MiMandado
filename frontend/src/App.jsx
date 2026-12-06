import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { OfflineProvider } from './context/OfflineContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { ToastContainer } from './components/ToastContainer.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { ListsPage } from './pages/ListsPage.jsx';
import { AdminCategoriesPage } from './pages/AdminCategoriesPage.jsx';
import { AdminCatalogPage } from './pages/AdminCatalogPage.jsx';
import { AdminUsersPage } from './pages/AdminUsersPage.jsx';

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? <Navigate to="/" replace /> : children;
}

function getRouterBasename() {
  const base = import.meta.env.BASE_URL || '/';
  return base.length > 1 ? base.replace(/\/+$/, '') : '/';
}

export default function App() {
  return (
    <OfflineProvider>
      <AuthProvider>
        <BrowserRouter basename={getRouterBasename()}>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <ListsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/categorias"
              element={
                <ProtectedRoute role="SUPERADMIN">
                  <AdminCategoriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/catalogo"
              element={
                <ProtectedRoute role="SUPERADMIN">
                  <AdminCatalogPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/usuarios"
              element={
                <ProtectedRoute role="SUPERADMIN">
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </BrowserRouter>
      </AuthProvider>
    </OfflineProvider>
  );
}
