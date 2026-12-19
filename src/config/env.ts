import type { AuthCredentials, SolarGateway } from '@/types/solar';

type EnvLoginMode = 'openapi_v1' | 'oauth2';

const VALID_GATEWAYS: SolarGateway[] = ['eu', 'intl', 'au', 'cn'];

function parseGateway(value: string | undefined): SolarGateway {
  const normalized = value?.trim().toLowerCase() as SolarGateway | undefined;
  return normalized && VALID_GATEWAYS.includes(normalized) ? normalized : 'eu';
}

function parseMode(value: string | undefined): EnvLoginMode {
  return value?.trim().toLowerCase() === 'oauth2' ? 'oauth2' : 'openapi_v1';
}

/**
 * Default values pre-filled on the login screen from `.env.local` (EXPO_PUBLIC_*).
 * Expo inlines EXPO_PUBLIC_* variables only when accessed via static dot notation.
 */
export const envAuthDefaults = {
  gateway: parseGateway(process.env.EXPO_PUBLIC_ISOLAR_GATEWAY),
  mode: parseMode(process.env.EXPO_PUBLIC_ISOLAR_MODE),
  appKey: process.env.EXPO_PUBLIC_ISOLAR_APP_KEY?.trim() ?? '',
  secretKey: process.env.EXPO_PUBLIC_ISOLAR_SECRET_KEY?.trim() ?? '',
  appId: process.env.EXPO_PUBLIC_ISOLAR_APP_ID?.trim() ?? '',
  userAccount: process.env.EXPO_PUBLIC_ISOLAR_USER_ACCOUNT?.trim() ?? '',
  userPassword: process.env.EXPO_PUBLIC_ISOLAR_USER_PASSWORD ?? '',
};

/**
 * Full credentials from `.env.local`. When present, the app signs in automatically
 * and never shows the login form. Only OpenAPI v1 can sign in without user input
 * (OAuth 2.0 always needs a browser authorization step).
 */
export const envCredentials: AuthCredentials | null =
  envAuthDefaults.mode === 'openapi_v1' &&
  envAuthDefaults.appKey &&
  envAuthDefaults.secretKey &&
  envAuthDefaults.userAccount &&
  envAuthDefaults.userPassword
    ? {
        mode: 'openapi_v1',
        gateway: envAuthDefaults.gateway,
        appKey: envAuthDefaults.appKey,
        secretKey: envAuthDefaults.secretKey,
        userAccount: envAuthDefaults.userAccount,
        userPassword: envAuthDefaults.userPassword,
      }
    : null;
