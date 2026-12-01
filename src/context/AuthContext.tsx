import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { OperatorUser } from '../types/index.ts';

interface BootstrapStatus {
  hasSocLead: boolean;
  requiresPasscode: boolean;
  totalUsers: number;
}

interface AuthContextValue {
  user: OperatorUser | null;
  accessToken: string | null;
  loading: boolean;
  bootstrapStatus: BootstrapStatus | null;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  login: (email: string, password: string) => Promise<void>;
  registerAnalyst: (name: string, email: string, password: string, department?: string) => Promise<void>;
  bootstrapSocLead: (name: string, email: string, password: string, passcode?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshBootstrapStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<OperatorUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const tokenRef = useRef<string | null>(null);

  const applySession = useCallback((token: string | null, nextUser: OperatorUser | null) => {
    tokenRef.current = token;
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      const json = await res.json();
      if (json.success) {
        setBootstrapStatus(json.data);
      }
    } catch {
      // Ignore network hiccup during boot
    }
  }, []);

  const attemptRefresh = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CanaryTrapSPA',
        },
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json.success && json.data?.accessToken) {
        applySession(json.data.accessToken, json.data.user);
        return json.data.accessToken as string;
      }
      return null;
    } catch {
      return null;
    }
  }, [applySession]);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshBootstrapStatus();
      await attemptRefresh();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [attemptRefresh, refreshBootstrapStatus]);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      if (tokenRef.current) {
        headers.set('Authorization', `Bearer ${tokenRef.current}`);
      }
      if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }

      let res = await fetch(url, { ...init, headers, credentials: 'include' });
      if (res.status === 401) {
        const renewed = await attemptRefresh();
        if (renewed) {
          headers.set('Authorization', `Bearer ${renewed}`);
          res = await fetch(url, { ...init, headers, credentials: 'include' });
        }
      }
      return res;
    },
    [attemptRefresh]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Sign in failed.');
      }
      applySession(json.data.accessToken, json.data.user);
    },
    [applySession]
  );

  const registerAnalyst = useCallback(
    async (name: string, email: string, password: string, department?: string) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, department }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Registration failed.');
      }
      applySession(json.data.accessToken, json.data.user);
      await refreshBootstrapStatus();
    },
    [applySession, refreshBootstrapStatus]
  );

  const bootstrapSocLead = useCallback(
    async (name: string, email: string, password: string, passcode?: string) => {
      const res = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, passcode }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'SOC Lead initialization failed.');
      }
      applySession(json.data.accessToken, json.data.user);
      await refreshBootstrapStatus();
    },
    [applySession, refreshBootstrapStatus]
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CanaryTrapSPA',
          ...(tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}),
        },
      });
    } finally {
      applySession(null, null);
    }
  }, [applySession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        loading,
        bootstrapStatus,
        authFetch,
        login,
        registerAnalyst,
        bootstrapSocLead,
        logout,
        refreshBootstrapStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
