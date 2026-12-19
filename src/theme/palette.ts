export interface AppPalette {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  // Energy semantic colors
  solar: string;
  solarSoft: string;
  home: string;
  homeSoft: string;
  gridExport: string;
  gridExportSoft: string;
  gridImport: string;
  gridImportSoft: string;
  battery: string;
  batterySoft: string;
  // Status colors
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  primary: string;
  primaryText: string;
  tabBarBg: string;
  tabBarBorder: string;
}

export const LightPalette: AppPalette = {
  isDark: false,
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceElevated: '#F8FAFC',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  solar: '#D97706',
  solarSoft: '#FEF3C7',
  home: '#2563EB',
  homeSoft: '#DBEAFE',
  gridExport: '#059669',
  gridExportSoft: '#D1FAE5',
  gridImport: '#DC2626',
  gridImportSoft: '#FEE2E2',
  battery: '#0D9488',
  batterySoft: '#CCFBF1',
  success: '#10B981',
  successSoft: '#DCFCE7',
  warning: '#F59E0B',
  warningSoft: '#FEF3C7',
  danger: '#EF4444',
  dangerSoft: '#FEE2E2',
  info: '#3B82F6',
  infoSoft: '#DBEAFE',
  primary: '#0F766E',
  primaryText: '#FFFFFF',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
};

export const DarkPalette: AppPalette = {
  isDark: true,
  background: '#0B1120',
  surface: '#131C31',
  surfaceElevated: '#1C2742',
  border: '#243252',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  solar: '#FBBF24',
  solarSoft: 'rgba(251, 191, 36, 0.16)',
  home: '#60A5FA',
  homeSoft: 'rgba(96, 165, 250, 0.16)',
  gridExport: '#34D399',
  gridExportSoft: 'rgba(52, 211, 153, 0.16)',
  gridImport: '#F87171',
  gridImportSoft: 'rgba(248, 113, 113, 0.16)',
  battery: '#2DD4BF',
  batterySoft: 'rgba(45, 212, 191, 0.16)',
  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.15)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.15)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.16)',
  info: '#60A5FA',
  infoSoft: 'rgba(96, 165, 250, 0.16)',
  primary: '#14B8A6',
  primaryText: '#042F2E',
  tabBarBg: '#0F172A',
  tabBarBorder: '#1E293B',
};
