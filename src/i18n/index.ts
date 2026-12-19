import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import sr from './locales/sr.json';
import type { LanguageSetting, PowerUnitSetting, ResolvedLanguage } from '@/types/solar';

export function detectDeviceLanguage(): ResolvedLanguage {
  const locales = Localization.getLocales();
  const primaryCode = locales[0]?.languageCode?.toLowerCase();
  if (primaryCode === 'sr' || primaryCode === 'hr' || primaryCode === 'bs') {
    return 'sr';
  }
  return 'en';
}

export function resolveLanguage(setting: LanguageSetting): ResolvedLanguage {
  if (setting === 'system') {
    return detectDeviceLanguage();
  }
  return setting;
}

if (!i18n.isInitialized) {
  // eslint-disable-next-line import/no-named-as-default-member
  i18n.use(initReactI18next).init({
    resources: {
      sr: { translation: sr },
      en: { translation: en },
    },
    lng: detectDeviceLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

export function getLocaleTag(lang: ResolvedLanguage): string {
  return lang === 'sr' ? 'sr-Latn-RS' : 'en-US';
}

export function formatNumber(
  value: number,
  lang: ResolvedLanguage,
  maximumFractionDigits = 1,
  minimumFractionDigits = 0
): string {
  if (!Number.isFinite(value)) return '0';
  try {
    return new Intl.NumberFormat(getLocaleTag(lang), {
      maximumFractionDigits,
      minimumFractionDigits,
    }).format(value);
  } catch {
    const fixed = value.toFixed(maximumFractionDigits);
    return lang === 'sr' ? fixed.replace('.', ',') : fixed;
  }
}

export function formatPower(
  watts: number,
  lang: ResolvedLanguage,
  unitSetting: PowerUnitSetting = 'auto'
): string {
  const abs = Math.abs(watts);
  if (unitSetting === 'kw' || abs >= 1000) {
    const kw = watts / 1000;
    const decimals = Math.abs(kw) >= 100 ? 1 : 2;
    return `${formatNumber(kw, lang, decimals, 1)} kW`;
  }
  return `${formatNumber(Math.round(watts), lang, 0, 0)} W`;
}

export function formatEnergy(kwh: number, lang: ResolvedLanguage): string {
  if (Math.abs(kwh) >= 10000) {
    return `${formatNumber(kwh / 1000, lang, 2, 1)} MWh`;
  }
  const decimals = Math.abs(kwh) >= 100 ? 1 : 1;
  return `${formatNumber(kwh, lang, decimals, 1)} kWh`;
}

export function formatMoney(amount: number, currency: string, lang: ResolvedLanguage): string {
  try {
    return new Intl.NumberFormat(getLocaleTag(lang), {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${formatNumber(amount, lang, 2, 2)} ${currency}`;
  }
}

export function formatPercent(value: number, lang: ResolvedLanguage): string {
  const clamped = Math.max(0, Math.min(100, value));
  return `${formatNumber(clamped, lang, 0, 0)}%`;
}

export function formatTimeShort(iso: string, lang: ResolvedLanguage): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  try {
    return new Intl.DateTimeFormat(getLocaleTag(lang), {
      hour: '2-digit',
      minute: '2-digit',
      hour12: lang === 'en' ? false : false,
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 5);
  }
}

export function formatDateTime(iso: string, lang: ResolvedLanguage): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(getLocaleTag(lang), {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export default i18n;
