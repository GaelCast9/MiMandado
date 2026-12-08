import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBasket, WifiOff, ShieldCheck, User, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useOffline } from '../context/OfflineContext.jsx';
import { APP_ENV } from '../config/api.js';

export function LoginPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { isOnline, addToast } = useOffline();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isOnline) {
      setError('Necesitas conexión a internet para iniciar sesión o crear una cuenta por primera vez.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login({ email, password });
        addToast(`¡Hola de nuevo, ${user.name}!`, 'success');
      } else {
        const user = await register({ name, email, password });
        addToast(`¡Bienvenido a MiMandado, ${user.name}!`, 'success');
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'No se pudo completar la operación.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-hero">
          <div className="auth-brand">
            <span className="brand-logo lg">
              <ShoppingBasket size={28} />
            </span>
            <div>
              <h1>
                MiMandado {APP_ENV === 'test' && <span className="env-pill">TEST</span>}
              </h1>
              <p>Tu lista de súper offline-first · Organiza por pasillos y compra sin señal.</p>
            </div>
          </div>

          <ul className="auth-features">
            <li>
              <span className="feat-badge">📶</span>
              <div>
                <strong>100% Offline en el súper</strong>
                <p>Marca productos comprados y agrega nuevos aunque no haya señal en los pasillos.</p>
              </div>
            </li>
            <li>
              <span className="feat-badge">🥬</span>
              <div>
                <strong>Agrupado por pasillo y categoría</strong>
                <p>Frutas, lácteos, carnes y limpieza ordenados para no dar vueltas de más.</p>
              </div>
            </li>
            <li>
              <span className="feat-badge">📲</span>
              <div>
                <strong>Instalable como PWA</strong>
                <p>Guárdala en tu celular como app nativa con sincronización automática.</p>
              </div>
            </li>
          </ul>
        </div>

        <div className="auth-card">
          {!isOnline && (
            <div className="alert alert-warning">
              <WifiOff size={16} />
              <span>Sin conexión. Conéctate para iniciar sesión y precargar tus listas.</span>
            </div>
          )}

          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Crear cuenta
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Nombre completo</label>
                <input
                  id="auth-name"
                  type="text"
                  className="input-primary"
                  placeholder="Ej. Gael Alcocer"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Correo electrónico</label>
              <input
                id="auth-email"
                type="email"
                className="input-primary"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="field">
              <label htmlFor="auth-pass">Contraseña</label>
              <input
                id="auth-pass"
                type="password"
                className="input-primary"
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              <span>
                {submitting
                  ? 'Procesando…'
                  : mode === 'login'
                    ? 'Entrar a MiMandado'
                    : 'Crear cuenta gratis'}
              </span>
              <ArrowRight size={17} />
            </button>
          </form>

          <div className="demo-accounts">
            <span className="demo-label">Accesos rápidos de demostración:</span>
            <div className="demo-buttons">
              <button
                type="button"
                className="btn-demo"
                onClick={() => fillDemo('demo@mimandado.com', 'Demo1234!')}
              >
                <User size={15} />
                <div>
                  <strong>Usuario Comprador</strong>
                  <small>demo@mimandado.com</small>
                </div>
              </button>
              <button
                type="button"
                className="btn-demo"
                onClick={() => fillDemo('admin@mimandado.com', 'Admin1234!')}
              >
                <ShieldCheck size={15} />
                <div>
                  <strong>SuperAdmin</strong>
                  <small>admin@mimandado.com</small>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
