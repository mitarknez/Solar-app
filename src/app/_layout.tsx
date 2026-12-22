import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { PreferencesProvider, usePreferences } from '@/context/PreferencesContext';
import '@/i18n';
import { syncNativeWidgetsFromStorage } from '@/storage/widgetSnapshot';
import {
  registerSolarWidgetBackgroundTask,
  syncSharedWidgetAuthConfig,
} from '@/widgets/backgroundRefresh';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      refetchOnReconnect: true,
    },
  },
});

function RootNavigator() {
  const { ready: prefsReady, palette } = usePreferences();
  const { ready: authReady, isAuthenticated, usesEnvCredentials, envLoginError, retryEnvLogin } =
    useAuth();
  const { t } = useTranslation();
  const [retrying, setRetrying] = React.useState(false);
  const segments = useSegments();
  const router = useRouter();

  const isReady = prefsReady && authReady;

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync();
    }
  }, [isReady]);

  useEffect(() => {
    if (!isReady || !isAuthenticated) return;
    void syncSharedWidgetAuthConfig();
    void syncNativeWidgetsFromStorage();
    void registerSolarWidgetBackgroundTask();
  }, [isReady, isAuthenticated]);

  useEffect(() => {
    if (!isReady) return;
    const inLogin = segments[0] === 'login';
    if (usesEnvCredentials) {
      // Credentials come from .env.local: the login form is never shown.
      if (inLogin) router.replace('/');
      return;
    }
    if (!isAuthenticated && !inLogin) {
      router.replace('/login');
    }
  }, [isReady, isAuthenticated, usesEnvCredentials, segments, router]);

  if (isReady && usesEnvCredentials && !isAuthenticated) {
    return (
      <View style={[styles.loader, { backgroundColor: palette.background }]}>
        {envLoginError && !retrying ? (
          <>
            <Text style={[styles.errorTitle, { color: palette.text }]}>
              {t('common.envLoginFailedTitle')}
            </Text>
            <Text style={[styles.errorText, { color: palette.textSecondary }]}>
              {t('common.envLoginFailed')}
              {'\n\n'}
              {envLoginError}
            </Text>
            <Pressable
              onPress={async () => {
                setRetrying(true);
                try {
                  await retryEnvLogin();
                } finally {
                  setRetrying(false);
                }
              }}
              style={[styles.retryButton, { backgroundColor: palette.primary }]}>
              <Text style={styles.retryText}>{t('common.retry')}</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator size="large" color={palette.primary} />
        )}
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={[styles.loader, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  const navTheme = palette.isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: palette.background,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
          primary: palette.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: palette.background,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
          primary: palette.primary,
        },
      };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" options={{ presentation: 'card' }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
  },
  retryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
