import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser, TenantPlan, TenantSummary } from '../types';
import { apiRequest, clearTokens, getStoredTokens, saveTokens } from '../lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  tenant: TenantSummary | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    companyName: string;
    plan?: TenantPlan;
    whatsapp?: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tenant, setTenant] = useState<TenantSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setTenant(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: AuthUser; tenant: TenantSummary | null }>('/auth/me');
      setUser(data.user);
      setTenant(data.tenant);
    } catch {
      clearTokens();
      setUser(null);
      setTenant(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{
      user: AuthUser;
      tenant: TenantSummary | null;
      tokens: { accessToken: string; refreshToken: string };
    }>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
    saveTokens(res.tokens.accessToken, res.tokens.refreshToken);
    setUser(res.user);
    setTenant(res.tenant);
    return res.user;
  }, []);

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      companyName: string;
      plan?: TenantPlan;
      whatsapp?: string;
    }) => {
      const res = await apiRequest<{
        user: AuthUser;
        tenant: TenantSummary;
        tokens: { accessToken: string; refreshToken: string };
      }>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(input),
      });
      saveTokens(res.tokens.accessToken, res.tokens.refreshToken);
      setUser(res.user);
      setTenant(res.tenant);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout network errors
    } finally {
      clearTokens();
      setUser(null);
      setTenant(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, tenant, loading, login, register, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
