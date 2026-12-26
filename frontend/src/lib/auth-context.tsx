"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getStoredToken, setStoredToken } from "./api";
import type { Cart, UserProfile } from "./types";

interface AuthContextValue {
  user: UserProfile | null;
  cart: Cart | null;
  loading: boolean;
  setSession: (token: string, user: UserProfile) => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshCart = useCallback(async () => {
    if (!getStoredToken()) {
      setCart(null);
      return;
    }
    try {
      const c = await api.getCart();
      setCart(c);
    } catch {
      // keep existing state on transient errors
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setCart(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.me();
      setUser(me);
      const c = await api.getCart();
      setCart(c);
    } catch {
      setStoredToken(null);
      setUser(null);
      setCart(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback((token: string, profile: UserProfile) => {
    setStoredToken(token);
    setUser(profile);
    api.getCart().then(setCart).catch(() => {});
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setCart(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, cart, loading, setSession, refreshUser, refreshCart, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
