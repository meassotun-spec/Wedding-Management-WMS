'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import type { ModuleKey, Permissions } from '@/lib/permissions';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: 'admin' | 'couple' | 'agency' | 'vendor' | 'guest';
  permissions?: Permissions;
}

export interface Wedding {
  id: number;
  owner_id: number;
  title: string;
  bride_name: string | null;
  groom_name: string | null;
  event_date: string;
  event_time: string | null;
  venue_name: string | null;
  location: string | null;
  map_url: string | null;
  budget: number;
  currency: 'USD' | 'KHR';
  telegram_chat_id: string | null;
  cover_image_url: string | null;
  notes: string | null;
  access_role?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  weddings: Wedding[];
  activeWeddingId: number | null;
  activeWedding: Wedding | null;
  setActiveWeddingId: (id: number) => void;
  setSession: (token: string, user: AuthUser) => void;
  /** Applies saved profile details, and a new token after a password change. */
  updateUser: (changes: Partial<AuthUser>, token?: string) => void;
  /** Whether the role allows this. Hides dead ends only: the API makes the real check. */
  can: (module: ModuleKey, level: 'view' | 'manage') => boolean;
  logout: () => void;
  refreshWeddings: (selectId?: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [weddings, setWeddings] = useState<Wedding[]>([]);
  const [activeWeddingId, setActiveId] = useState<number | null>(null);

  const refreshWeddings = useCallback(async (selectId?: number) => {
    try {
      const list = await apiFetch<Wedding[]>('/weddings');
      setWeddings(list);
      const saved = typeof window !== 'undefined' ? Number(localStorage.getItem('wms_wedding_id')) : 0;
      const chosen =
        selectId ??
        (list.some((w) => w.id === saved) ? saved : list[0]?.id ?? null);
      setActiveId(chosen);
      if (chosen && typeof window !== 'undefined') {
        localStorage.setItem('wms_wedding_id', String(chosen));
      }
    } catch {
      setWeddings([]);
    }
  }, []);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('wms_token') : null;
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<any>('/auth/me')
      .then(async (me) => {
        setUser({
          id: me.id,
          email: me.email,
          fullName: me.full_name,
          role: me.role,
          permissions: me.permissions,
        });
        await refreshWeddings();
      })
      .catch(() => {
        localStorage.removeItem('wms_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [refreshWeddings]);

  const setSession = (token: string, nextUser: AuthUser) => {
    localStorage.setItem('wms_token', token);
    setUser(nextUser);
    // Stay in the loading state until weddings arrive, so the dashboard does
    // not flash "create a wedding first" straight after signing in.
    setLoading(true);
    void refreshWeddings().finally(() => setLoading(false));
  };

  const updateUser = useCallback((changes: Partial<AuthUser>, token?: string) => {
    if (token) localStorage.setItem('wms_token', token);
    setUser((prev) => prev && { ...prev, ...changes });
  }, []);

  const can = (module: ModuleKey, level: 'view' | 'manage') => {
    const granted = user?.permissions?.[module];
    return granted === 'manage' || granted === level;
  };

  const logout = () => {
    localStorage.removeItem('wms_token');
    localStorage.removeItem('wms_wedding_id');
    setUser(null);
    setWeddings([]);
    setActiveId(null);
  };

  const setActiveWeddingId = (id: number) => {
    setActiveId(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem('wms_wedding_id', String(id));
    }
  };

  const activeWedding = weddings.find((w) => w.id === activeWeddingId) ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        weddings,
        activeWeddingId,
        activeWedding,
        setActiveWeddingId,
        setSession,
        updateUser,
        can,
        logout,
        refreshWeddings,
      }}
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
