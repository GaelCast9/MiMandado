import { NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingBasket,
  Tags,
  Package,
  Users,
  Wifi,
  WifiOff,
  Download,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useOffline } from '../context/OfflineContext.jsx';
import { APP_ENV } from '../config/api.js';
import { OfflineBanner } from './OfflineBanner.jsx';

export function Layout({ children, onSyncNow }) {
  const { user, isSuperAdmin, logout } = useAuth();
  const {
    isOnline,
    simulatedOffline,
    toggleSimulatedOffline,
    canInstall,
    promptInstall,
    pendingCount,
  } = useOffline();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <NavLink to="/" className="brand-link">
              <span className="brand-logo" aria-hidden="true">
                <ShoppingBasket size={22} />
              </span>
              <div className="brand-copy">
                <span className="brand-title">
                  MiMandado
                  {APP_ENV === 'test' && <span className="env-pill">TEST</span>}
                </span>
                <span className="brand-subtitle">Lista de súper offline</span>
              </div>
            </NavLink>

            <nav className="desktop-nav" aria-label="Navegación principal">
              <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <ShoppingBasket size={17} />
                <span>Mi Lista</span>
              </NavLink>
              {isSuperAdmin && (
                <>
                  <NavLink
                    to="/admin/categorias"
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Tags size={17} />
                    <span>Categorías</span>
                  </NavLink>
                  <NavLink
                    to="/admin/catalogo"
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Package size={17} />
                    <span>Catálogo</span>
                  </NavLink>
                  <NavLink
                    to="/admin/usuarios"
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Users size={17} />
                    <span>Usuarios</span>
                  </NavLink>
                </>
              )}
            </nav>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`conn-pill ${isOnline ? 'online' : 'offline'}`}
              onClick={toggleSimulatedOffline}
              title={
                simulatedOffline
                  ? 'Modo offline simulado activo — clic para reconectar'
                  : 'Clic para simular modo sin señal del supermercado'
              }
            >
              {isOnline ? <Wifi size={15} /> : <WifiOff size={15} />}
              <span>{isOnline ? 'En línea' : 'Sin señal'}</span>
              {pendingCount > 0 && <span className="pending-dot">{pendingCount}</span>}
            </button>

            {canInstall && (
              <button
                type="button"
                className="btn-install"
                onClick={promptInstall}
                title="Instalar MiMandado como app en tu dispositivo"
              >
                <Download size={15} />
                <span className="hide-xs">Instalar</span>
              </button>
            )}

            <div className="user-chip" title={`${user?.name} (${user?.role})`}>
              <span className={`role-dot ${isSuperAdmin ? 'admin' : 'user'}`}>
                {isSuperAdmin ? <ShieldCheck size={14} /> : <UserIcon size={14} />}
              </span>
              <span className="user-chip-name hide-sm">{user?.name}</span>
            </div>

            <button
              type="button"
              className="btn-icon-ghost"
              onClick={handleLogout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <OfflineBanner onSyncNow={onSyncNow} />

      <main className="main-content">{children}</main>

      <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
        <NavLink to="/" end className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
          <ShoppingBasket size={20} />
          <span>Mi Lista</span>
        </NavLink>
        {isSuperAdmin && (
          <>
            <NavLink
              to="/admin/categorias"
              className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}
            >
              <Tags size={20} />
              <span>Categorías</span>
            </NavLink>
            <NavLink
              to="/admin/catalogo"
              className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}
            >
              <Package size={20} />
              <span>Catálogo</span>
            </NavLink>
            <NavLink
              to="/admin/usuarios"
              className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}
            >
              <Users size={20} />
              <span>Usuarios</span>
            </NavLink>
          </>
        )}
      </nav>
    </div>
  );
}
