import * as React from 'react';
import type { AuthResponse, ThemeMode, UserAccount } from '@autoapply/shared-types';
import { apiRequest, getAuthToken, setAuthToken } from '@/lib/api';
import { useTheme } from '@/components/theme-provider';

interface AuthContextValue {
  user: UserAccount | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateSettings: (payload: {
    name?: string;
    themePreference?: ThemeMode;
    localOnlyMode?: boolean;
  }) => Promise<UserAccount>;
  setUserDirect: (user: UserAccount) => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<UserAccount | null>(null);
  const [loading, setLoading] = React.useState(true);
  const { setTheme } = useTheme();

  const refreshUser = React.useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ user: UserAccount }>('/api/auth/me');
      setUser(data.user);
      if (data.user.themePreference) {
        setTheme(data.user.themePreference);
      }
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  React.useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = React.useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<AuthResponse>('/api/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.token);
      setUser(data.user);
      if (data.user.themePreference) {
        setTheme(data.user.themePreference);
      }
    },
    [setTheme]
  );

  const register = React.useCallback(
    async (name: string, email: string, password: string) => {
      const data = await apiRequest<AuthResponse>('/api/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ name, email, password }),
      });
      setAuthToken(data.token);
      setUser(data.user);
      if (data.user.themePreference) {
        setTheme(data.user.themePreference);
      }
    },
    [setTheme]
  );

  const logout = React.useCallback(async () => {
    try {
      if (getAuthToken()) {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      }
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const updateSettings = React.useCallback(
    async (payload: {
      name?: string;
      themePreference?: ThemeMode;
      localOnlyMode?: boolean;
    }) => {
      const data = await apiRequest<{ user: UserAccount }>('/api/auth/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setUser(data.user);
      if (payload.themePreference) {
        setTheme(payload.themePreference);
      }
      return data.user;
    },
    [setTheme]
  );

  const setUserDirect = React.useCallback((nextUser: UserAccount) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateSettings,
        setUserDirect,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
