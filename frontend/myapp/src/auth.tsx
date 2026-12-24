import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api, getToken, setToken } from './api';
import type { AuthResponse, MeResponse, User } from './types';

interface AuthContextValue {
  user: User | null;
  permissions: string[];
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    setPermissions([]);
  }, []);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const data = await api.get<MeResponse>('/auth/me');
        if (!active) return;
        setUser(data.user);
        setPermissions(data.permissions);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    };
    void restore();
    const onUnauthorized = () => clearSession();
    window.addEventListener('sirabi:unauthorized', onUnauthorized);
    return () => {
      active = false;
      window.removeEventListener('sirabi:unauthorized', onUnauthorized);
    };
  }, [clearSession]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<AuthResponse>('/auth/login', { email, password }, false);
    setToken(data.token);
    setUser(data.user);
    setPermissions(data.permissions);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // a sessão local é sempre limpa
    }
    clearSession();
  }, [clearSession]);

  const can = useCallback((permission: string) => {
    if (!user) return false;
    return user.role === 'superadmin' || permissions.includes(permission);
  }, [user, permissions]);

  return (
    <AuthContext.Provider value={{ user, permissions, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
