import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, TOKEN_KEY, USER_KEY } from '../config/api.js';

const AuthContext = createContext(null);

function readCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => readCachedUser());
  const [loading, setLoading] = useState(true);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function verifySession() {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (!savedToken) {
        if (!cancelled) setLoading(false);
        return;
      }

      // Si estamos offline pero hay sesion cacheada, permitimos abrir la PWA sin bloquear
      if (!navigator.onLine && readCachedUser()) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        const res = await apiRequest('/api/auth/me', { token: savedToken });
        if (!cancelled) {
          localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
          setUser(res.data.user);
        }
      } catch (err) {
        if (!cancelled) {
          if (err.status === 401 || err.status === 403) {
            logout();
          }
          // Si es error de red, mantenemos la sesion cacheada para modo offline
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [logout]);

  const login = useCallback(
    async ({ email, password }) => {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        token: '',
      });
      persistSession(res.data.token, res.data.user);
      return res.data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, password }) => {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name, email, password },
        token: '',
      });
      persistSession(res.data.token, res.data.user);
      return res.data.user;
    },
    [persistSession]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        isAuthenticated: Boolean(token && user),
        isSuperAdmin: user?.role === 'SUPERADMIN',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
