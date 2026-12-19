import { Ionicons } from '@expo/vector-icons';
import * as AuthSession from 'expo-auth-session';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { buildOAuthAuthorizeUrl } from '@/api/isolarcloud';
import { envAuthDefaults } from '@/config/env';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import type { AuthCredentials, SolarGateway } from '@/types/solar';

WebBrowser.maybeCompleteAuthSession();

type LoginTab = 'openapi_v1' | 'oauth2';

const GATEWAYS: { id: SolarGateway; labelKey: string }[] = [
  { id: 'eu', labelKey: 'login.gatewayEu' },
  { id: 'intl', labelKey: 'login.gatewayIntl' },
  { id: 'au', labelKey: 'login.gatewayAu' },
  { id: 'cn', labelKey: 'login.gatewayCn' },
];

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { palette, resolvedLanguage, setLanguageSetting } = usePreferences();
  const { credentials, isAuthenticated, loginOpenApi, completeOAuthLogin, startDemoMode } =
    useAuth();

  const savedCreds = credentials?.mode !== 'demo' ? credentials : null;

  const [mode, setMode] = useState<LoginTab>(
    savedCreds?.mode === 'oauth2'
      ? 'oauth2'
      : savedCreds?.mode === 'openapi_v1'
        ? 'openapi_v1'
        : envAuthDefaults.mode
  );
  const [gateway, setGateway] = useState<SolarGateway>(
    savedCreds?.gateway ?? envAuthDefaults.gateway
  );
  const [appKey, setAppKey] = useState(savedCreds?.appKey || envAuthDefaults.appKey);
  const [secretKey, setSecretKey] = useState(savedCreds?.secretKey || envAuthDefaults.secretKey);
  const [appId, setAppId] = useState(savedCreds?.appId || envAuthDefaults.appId);
  const [userAccount, setUserAccount] = useState(
    savedCreds?.userAccount || envAuthDefaults.userAccount
  );
  const [userPassword, setUserPassword] = useState(
    savedCreds?.userPassword || envAuthDefaults.userPassword
  );
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectUri = AuthSession.makeRedirectUri({
    scheme: 'solarapp',
    path: 'oauth/callback',
  });

  const handleConnectOpenApi = async () => {
    setError(null);
    if (!appKey.trim() || !secretKey.trim()) {
      setError(t('login.validationMissingKeys'));
      return;
    }
    if (!userAccount.trim() || !userPassword) {
      setError(t('login.validationMissingAccount'));
      return;
    }

    setLoading(true);
    try {
      const creds: AuthCredentials = {
        mode: 'openapi_v1',
        gateway,
        appKey: appKey.trim(),
        secretKey: secretKey.trim(),
        userAccount: userAccount.trim(),
        userPassword,
      };
      await loginOpenApi(creds);
      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  const handleConnectOAuth2 = async () => {
    setError(null);
    if (!appKey.trim() || !secretKey.trim()) {
      setError(t('login.validationMissingKeys'));
      return;
    }
    if (!appId.trim()) {
      setError(t('login.validationMissingAppId'));
      return;
    }

    setLoading(true);
    try {
      const authUrl = buildOAuthAuthorizeUrl({
        gateway,
        appId: appId.trim(),
        redirectUri,
      });

      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
      if (result.type === 'success' && result.url) {
        const parsed = new URL(result.url);
        const code = parsed.searchParams.get('code');
        if (!code) {
          throw new Error('Authorization code not found in callback URL.');
        }
        const creds: AuthCredentials = {
          mode: 'oauth2',
          gateway,
          appKey: appKey.trim(),
          secretKey: secretKey.trim(),
          appId: appId.trim(),
          redirectUri,
        };
        await completeOAuthLogin(creds, code);
        router.replace('/(tabs)');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setLoading(true);
    setError(null);
    try {
      await startDemoMode();
      router.replace('/(tabs)');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          {/* Top bar with quick SR / EN switcher */}
          <View style={styles.topRow}>
            <View style={styles.brandBadge}>
              {isAuthenticated && (
                <Pressable onPress={() => router.back()} style={styles.backBtn}>
                  <Ionicons name="arrow-back" size={22} color={palette.text} />
                </Pressable>
              )}
              <Ionicons name="sunny" size={22} color={palette.solar} />
              <Text style={[styles.brandText, { color: palette.text }]}>
                {t('common.appName')}
              </Text>
            </View>
            <View
              style={[
                styles.langSwitch,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              {(['sr', 'en'] as const).map((lang) => {
                const active = resolvedLanguage === lang;
                return (
                  <Pressable
                    key={lang}
                    onPress={() => void setLanguageSetting(lang)}
                    style={[
                      styles.langPill,
                      active && { backgroundColor: palette.primary },
                    ]}>
                    <Text
                      style={[
                        styles.langPillText,
                        { color: active ? palette.primaryText : palette.textSecondary },
                      ]}>
                      {lang.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Text style={[styles.title, { color: palette.text }]}>{t('login.title')}</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {t('login.subtitle')}
          </Text>

          {/* Auth Mode Selector */}
          <View
            style={[
              styles.segmentWrap,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            {(
              [
                { id: 'openapi_v1', label: t('login.modeOpenApi') },
                { id: 'oauth2', label: t('login.modeOAuth2') },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    setMode(tab.id);
                    setError(null);
                  }}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: palette.primary },
                  ]}>
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? palette.primaryText : palette.textSecondary },
                    ]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Form Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            {/* Gateway Selector */}
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t('login.gatewayLabel')}
            </Text>
            <View style={styles.gatewayGrid}>
              {GATEWAYS.map((g) => {
                const active = gateway === g.id;
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => setGateway(g.id)}
                    style={[
                      styles.gatewayChip,
                      {
                        backgroundColor: active
                          ? palette.primary
                          : palette.surfaceElevated,
                        borderColor: active ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.gatewayText,
                        { color: active ? palette.primaryText : palette.text },
                      ]}
                      numberOfLines={1}>
                      {t(g.labelKey)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* App Key */}
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t('login.appKeyLabel')}
            </Text>
            <TextInput
              value={appKey}
              onChangeText={setAppKey}
              placeholder={t('login.appKeyPlaceholder')}
              placeholderTextColor={palette.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.input,
                {
                  color: palette.text,
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            />

            {/* Secret Key */}
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t('login.secretKeyLabel')}
            </Text>
            <TextInput
              value={secretKey}
              onChangeText={setSecretKey}
              placeholder={t('login.secretKeyPlaceholder')}
              placeholderTextColor={palette.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={[
                styles.input,
                {
                  color: palette.text,
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            />

            {mode === 'openapi_v1' ? (
              <>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t('login.accountLabel')}
                </Text>
                <TextInput
                  value={userAccount}
                  onChangeText={setUserAccount}
                  placeholder={t('login.accountPlaceholder')}
                  placeholderTextColor={palette.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  style={[
                    styles.input,
                    {
                      color: palette.text,
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                />

                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t('login.passwordLabel')}
                </Text>
                <View style={styles.passwordWrap}>
                  <TextInput
                    value={userPassword}
                    onChangeText={setUserPassword}
                    placeholder={t('login.passwordPlaceholder')}
                    placeholderTextColor={palette.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry={!showPassword}
                    style={[
                      styles.input,
                      styles.passwordInput,
                      {
                        color: palette.text,
                        backgroundColor: palette.surfaceElevated,
                        borderColor: palette.border,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeBtn}>
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={palette.textSecondary}
                    />
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t('login.appIdLabel')}
                </Text>
                <TextInput
                  value={appId}
                  onChangeText={setAppId}
                  placeholder={t('login.appIdPlaceholder')}
                  placeholderTextColor={palette.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    {
                      color: palette.text,
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.infoBox,
                    { backgroundColor: palette.infoSoft, borderColor: palette.info },
                  ]}>
                  <Text style={[styles.infoLabel, { color: palette.info }]}>
                    {t('login.redirectHint')}
                  </Text>
                  <Text style={[styles.codeText, { color: palette.text }]} selectable>
                    {redirectUri}
                  </Text>
                </View>
              </>
            )}

            {error && (
              <View style={[styles.errorBox, { backgroundColor: palette.dangerSoft }]}>
                <Ionicons name="alert-circle" size={18} color={palette.danger} />
                <Text style={[styles.errorText, { color: palette.danger }]}>{error}</Text>
              </View>
            )}

            <Pressable
              disabled={loading}
              onPress={mode === 'openapi_v1' ? handleConnectOpenApi : handleConnectOAuth2}
              style={[
                styles.primaryBtn,
                { backgroundColor: palette.primary, opacity: loading ? 0.7 : 1 },
              ]}>
              {loading ? (
                <ActivityIndicator color={palette.primaryText} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                  {mode === 'openapi_v1' ? t('login.connectButton') : t('login.oauthButton')}
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: palette.border }]} />
            <Text style={[styles.dividerText, { color: palette.textMuted }]}>
              {t('login.or')}
            </Text>
            <View style={[styles.dividerLine, { backgroundColor: palette.border }]} />
          </View>

          <Pressable
            disabled={loading}
            onPress={handleDemo}
            style={[
              styles.secondaryBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Ionicons name="flask-outline" size={18} color={palette.solar} />
            <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
              {t('login.tryDemoButton')}
            </Text>
          </Pressable>

          <View style={styles.securityRow}>
            <Ionicons name="shield-checkmark-outline" size={16} color={palette.textMuted} />
            <Text style={[styles.securityText, { color: palette.textMuted }]}>
              {t('login.securityNote')}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    marginRight: 4,
    padding: 4,
  },
  brandText: {
    fontSize: 17,
    fontWeight: '800',
  },
  langSwitch: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  langPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  gatewayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gatewayChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  gatewayText: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
  },
  passwordWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 44,
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },
  infoBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 4,
    marginTop: 4,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  codeText: {
    fontSize: 12,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  errorText: {
    fontSize: 13,
    flex: 1,
    fontWeight: '500',
  },
  primaryBtn: {
    marginTop: 8,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  securityText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
});
