import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AuthResponse } from '../types';
import { login as loginApi } from '../api/auth';
import { clearSession, getSavedSession, saveSession } from '../utils/storage';

interface AuthContextValue {
  session: AuthResponse | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  logout: () => Promise<void>;
  setSession: React.Dispatch<React.SetStateAction<AuthResponse | null>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function asNumber(value: any): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function asString(value: any): string | null {
  if (value === undefined || value === null) return null;
  const parsed = String(value).trim();
  return parsed ? parsed : null;
}

function pickFirstNumber(...values: any[]): number | null {
  for (const value of values) {
    const parsed = asNumber(value);
    if (parsed !== null) return parsed;
  }
  return null;
}

function pickFirstString(...values: any[]): string | null {
  for (const value of values) {
    const parsed = asString(value);
    if (parsed) return parsed;
  }
  return null;
}

function normalizeSession(session: any): AuthResponse | null {
  if (!session) return null;

  const normalized: AuthResponse = {
    token: asString(session.token) || '',
    tokenType: asString(session.tokenType) || 'Bearer',
    userId: pickFirstNumber(session.userId, session.id, session.user?.id) || 0,

    agentProfileId: pickFirstNumber(
      session.agentProfileId,
      session.agentProfile?.id,
      session.profile?.id,
      session.user?.agentProfileId
    ),

    fullName:
      pickFirstString(
        session.fullName,
        session.user?.fullName,
        session.profile?.fullName,
        [session.firstName, session.lastName].filter(Boolean).join(' '),
        [session.user?.firstName, session.user?.lastName].filter(Boolean).join(' ')
      ) || '',

    email:
      (
        pickFirstString(
          session.email,
          session.user?.email,
          session.profile?.email
        ) || ''
      ).toLowerCase(),

    role:
      pickFirstString(
        session.role,
        session.roleName,
        session.user?.role,
        session.user?.roleName,
        session.user?.role?.name,
        session.profile?.role
      ) as AuthResponse['role'],

    agencyId: pickFirstNumber(
      session.agencyId,
      session.agency?.id,
      session.user?.agencyId,
      session.user?.agency?.id,
      session.profile?.agencyId,
      session.profile?.agency?.id
    ),

    agencyName: pickFirstString(
      session.agencyName,
      session.agency?.name,
      session.user?.agencyName,
      session.user?.agency?.name,
      session.profile?.agencyName,
      session.profile?.agency?.name
    ),

    departmentId: pickFirstNumber(
      session.departmentId,
      session.department?.id,
      session.user?.departmentId,
      session.user?.department?.id,
      session.profile?.departmentId,
      session.profile?.department?.id
    ),

    departmentName: pickFirstString(
      session.departmentName,
      session.department?.name,
      session.user?.departmentName,
      session.user?.department?.name,
      session.profile?.departmentName,
      session.profile?.department?.name
    ),
  };

  console.log('[AuthContext] normalizeSession input:', session);
  console.log('[AuthContext] normalizeSession output:', normalized);

  if (!normalized.token) {
    return null;
  }

  return normalized;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSession = async () => {
      try {
        const saved = await getSavedSession();
        const normalized = normalizeSession(saved);

        console.log('[AuthContext] saved session:', saved);
        console.log('[AuthContext] normalized saved session:', normalized);

        setSession(normalized);
      } catch (error) {
        console.error('[AuthContext] Error loading saved session:', error);
        setSession(null);
      } finally {
        setIsLoading(false);
      }
    };

    loadSession();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      isAuthenticated: Boolean(session?.token),
      setSession,

      login: async (email, password) => {
        const response = await loginApi(email, password);

        console.log('[AuthContext] raw login response:', response);

        const normalized = normalizeSession(response);

        if (!normalized?.token) {
          throw new Error("Le backend n'a pas renvoyé de jeton de connexion valide.");
        }

        await clearSession();
        await saveSession(normalized);
        setSession(normalized);

        console.log('[AuthContext] final stored session:', normalized);

        return normalized;
      },

      logout: async () => {
        await clearSession();
        setSession(null);
      },
    }),
    [session, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}