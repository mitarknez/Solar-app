import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  exchangeOAuthCode,
  ISolarCloudError,
  loginWithOpenApiV1,
  refreshAuthSession,
} from '@/api/isolarcloud';
import { envCredentials } from '@/config/env';
import {
  clearAuthStorage,
  loadCredentials,
  loadSession,
  saveCredentials,
  saveSession,
} from '@/storage/secureAuth';
import { clearWidgetSnapshot } from '@/storage/widgetSnapshot';
import {
  syncSharedWidgetAuthConfig,
  unregisterSolarWidgetBackgroundTask,
} from '@/widgets/backgroundRefresh';
import type { AuthCredentials, AuthSession } from '@/types/solar';

interface AuthContextValue {
  ready: boolean;
  credentials: AuthCredentials | null;
  session: AuthSession | null;
  isAuthenticated: boolean;
  /** True when credentials come from `.env.local` (no login form). */
  usesEnvCredentials: boolean;
  /** Set when automatic sign-in with `.env.local` credentials failed. */
  envLoginError: string | null;
  retryEnvLogin: () => Promise<void>;
  loginOpenApi: (creds: AuthCredentials) => Promise<void>;
  completeOAuthLogin: (creds: AuthCredentials, code: string) => Promise<void>;
  startDemoMode: () => Promise<void>;
  selectPlant: (plantId: string) => Promise<void>;
  setDemoIncludeBattery: (include: boolean) => Promise<void>;
  withAutoRefresh: <T>(
    fn: (creds: AuthCredentials, session: AuthSession) => Promise<T>
  ) => Promise<T>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [credentials, setCredentials] = useState<AuthCredentials | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [envLoginError, setEnvLoginError] = useState<string | null>(null);

  const loginWithEnv = useCallback(async (previous: AuthSession | null) => {
    if (!envCredentials) return;
    setEnvLoginError(null);
    try {
      const next = await loginWithOpenApiV1(envCredentials);
      const withPlant: AuthSession = { ...next, selectedPlantId: previous?.selectedPlantId };
      await Promise.all([saveCredentials(envCredentials), saveSession(withPlant)]);
      setCredentials(envCredentials);
      setSession(withPlant);
    } catch (err) {
      setEnvLoginError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [storedCreds, storedSession] = await Promise.all([
          loadCredentials(),
          loadSession(),
        ]);
        if (!mounted) return;

        if (envCredentials) {
          // .env.local is the source of truth: reuse the stored session only if it
          // was created with the same credentials and has not expired.
          const sameCreds =
            storedCreds?.mode === envCredentials.mode &&
            storedCreds.gateway === envCredentials.gateway &&
            storedCreds.appKey === envCredentials.appKey &&
            storedCreds.secretKey === envCredentials.secretKey &&
            storedCreds.userAccount === envCredentials.userAccount &&
            storedCreds.userPassword === envCredentials.userPassword;
          const sessionValid =
            sameCreds &&
            storedSession?.mode === 'openapi_v1' &&
            (!storedSession.expiresAt || storedSession.expiresAt > Date.now());
          if (sessionValid) {
            setCredentials(envCredentials);
            setSession(storedSession);
          } else {
            await loginWithEnv(sameCreds ? storedSession : null);
          }
          return;
        }

        setCredentials(storedCreds);
        setSession(storedSession);
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loginWithEnv]);

  const retryEnvLogin = useCallback(() => loginWithEnv(session), [loginWithEnv, session]);

  useEffect(() => {
    if (!credentials || !session) return;
    void syncSharedWidgetAuthConfig();
  }, [credentials, session]);

  const loginOpenApi = useCallback(async (creds: AuthCredentials) => {
    const newSession = await loginWithOpenApiV1(creds);
    await Promise.all([saveCredentials(creds), saveSession(newSession)]);
    setCredentials(creds);
    setSession(newSession);
  }, []);

  const completeOAuthLogin = useCallback(async (creds: AuthCredentials, code: string) => {
    const newSession = await exchangeOAuthCode(creds, code);
    await Promise.all([saveCredentials(creds), saveSession(newSession)]);
    setCredentials(creds);
    setSession(newSession);
  }, []);

  const startDemoMode = useCallback(async () => {
    const demoCreds: AuthCredentials = {
      mode: 'demo',
      gateway: 'eu',
      appKey: 'DEMO',
      secretKey: 'DEMO',
    };
    const demoSession: AuthSession = {
      mode: 'demo',
      gateway: 'eu',
      accessToken: 'demo-token',
      selectedPlantId: 'demo-plant-1',
      demoIncludeBattery: false,
    };
    await Promise.all([saveCredentials(demoCreds), saveSession(demoSession)]);
    setCredentials(demoCreds);
    setSession(demoSession);
  }, []);

  const selectPlant = useCallback(
    async (plantId: string) => {
      if (!session) return;
      const next: AuthSession = { ...session, selectedPlantId: plantId };
      await saveSession(next);
      setSession(next);
    },
    [session]
  );

  const setDemoIncludeBattery = useCallback(
    async (include: boolean) => {
      if (!session || session.mode !== 'demo') return;
      const next: AuthSession = { ...session, demoIncludeBattery: include };
      await saveSession(next);
      setSession(next);
    },
    [session]
  );

  const withAutoRefresh = useCallback(
    async <T,>(
      fn: (creds: AuthCredentials, currentSession: AuthSession) => Promise<T>
    ): Promise<T> => {
      if (!credentials || !session) {
        throw new ISolarCloudError('Not authenticated', 'NO_AUTH', true);
      }
      try {
        return await fn(credentials, session);
      } catch (err) {
        if (err instanceof ISolarCloudError && err.isAuthError && session.mode !== 'demo') {
          const refreshed = await refreshAuthSession(credentials, session);
          await saveSession(refreshed);
          setSession(refreshed);
          return fn(credentials, refreshed);
        }
        throw err;
      }
    },
    [credentials, session]
  );

  const signOut = useCallback(async () => {
    await Promise.all([
      clearAuthStorage(),
      clearWidgetSnapshot(),
      unregisterSolarWidgetBackgroundTask(),
    ]);
    setCredentials(null);
    setSession(null);
    if (envCredentials) {
      // With .env.local credentials there is no login form: sign straight back in.
      await loginWithEnv(null);
    }
  }, [loginWithEnv]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      credentials,
      session,
      isAuthenticated: Boolean(session && credentials),
      usesEnvCredentials: envCredentials !== null,
      envLoginError,
      retryEnvLogin,
      loginOpenApi,
      completeOAuthLogin,
      startDemoMode,
      selectPlant,
      setDemoIncludeBattery,
      withAutoRefresh,
      signOut,
    }),
    [
      ready,
      credentials,
      session,
      envLoginError,
      retryEnvLogin,
      loginOpenApi,
      completeOAuthLogin,
      startDemoMode,
      selectPlant,
      setDemoIncludeBattery,
      withAutoRefresh,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
