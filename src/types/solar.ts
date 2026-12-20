export type LanguageSetting = 'system' | 'sr' | 'en';
export type ResolvedLanguage = 'sr' | 'en';
export type ThemeSetting = 'system' | 'light' | 'dark';
export type PowerUnitSetting = 'auto' | 'kw';

export type SolarGateway = 'eu' | 'intl' | 'au' | 'cn';

export const GATEWAY_URLS: Record<SolarGateway, string> = {
  eu: 'https://gateway.isolarcloud.eu',
  intl: 'https://gateway.isolarcloud.com.hk',
  au: 'https://augateway.isolarcloud.com',
  cn: 'https://gateway.isolarcloud.com',
};

export const OAUTH_WEB_URLS: Record<SolarGateway, string> = {
  eu: 'https://web3.isolarcloud.eu/#/authorized-app',
  intl: 'https://www.isolarcloud.com.hk/#/authorized-app',
  au: 'https://au.isolarcloud.com/#/authorized-app',
  cn: 'https://www.isolarcloud.com/#/authorized-app',
};

export type AuthMode = 'openapi_v1' | 'oauth2' | 'demo';

export interface AuthCredentials {
  mode: AuthMode;
  gateway: SolarGateway;
  appKey: string;
  secretKey: string;
  /** Used in openapi_v1 mode (email or username) */
  userAccount?: string;
  /** Used in openapi_v1 mode */
  userPassword?: string;
  /** Used in oauth2 mode (Developer Portal Application ID) */
  appId?: string;
  /** Used in oauth2 mode */
  redirectUri?: string;
}

export interface AuthSession {
  mode: AuthMode;
  gateway: SolarGateway;
  accessToken: string;
  refreshToken?: string;
  userId?: string;
  expiresAt?: number;
  selectedPlantId?: string;
  /** Demo-only toggle to preview conditional Battery UI */
  demoIncludeBattery?: boolean;
}

export type PlantStatus = 'normal' | 'alarm' | 'offline' | 'standby';

/** Revenue figures reported by iSolarCloud (values in `currency`). */
export interface PlantIncome {
  currency: string;
  today?: number;
  year?: number;
  total?: number;
  /** Feed-in / energy price per kWh configured on the plant */
  pricePerKwh?: number;
}

export interface PlantSummary {
  id: string;
  name: string;
  status: PlantStatus;
  installedPowerKw: number;
  location?: string;
  timezone?: string;
  currentPowerW: number;
  yieldTodayKwh: number;
  totalYieldKwh: number;
  hasBattery: boolean;
  hasMeter: boolean;
  income?: PlantIncome;
}

export type DeviceKind = 'inverter' | 'meter' | 'comm_module' | 'battery' | 'other';

export interface DeviceInfo {
  id: string;
  psKey: string;
  deviceType?: number;
  name: string;
  serialNumber: string;
  kind: DeviceKind;
  status: PlantStatus;
  model?: string;
}

export interface BatteryData {
  /** State of charge 0..100 */
  socPercent: number;
  /** Positive = charging (W), Negative = discharging (W), 0 = idle */
  powerW: number;
  state: 'charging' | 'discharging' | 'idle';
  estimatedHoursRemaining?: number;
  temperatureC?: number;
  sohPercent?: number;
  dailyChargeKwh?: number;
  dailyDischargeKwh?: number;
}

export interface PlantRealtimeData {
  plantId: string;
  plantName: string;
  status: PlantStatus;
  updatedAt: string; // ISO timestamp
  /** Instantaneous PV solar generation in W (>= 0) */
  pvPowerW: number;
  /** Instantaneous house / load consumption in W (>= 0) */
  loadPowerW: number;
  /**
   * Grid power in W:
   * Positive = importing from grid (buying)
   * Negative = exporting to grid (selling/feeding in)
   */
  gridPowerW: number;
  /** Today's cumulative values */
  yieldTodayKwh: number;
  gridImportTodayKwh: number;
  gridExportTodayKwh: number;
  loadTodayKwh: number;
  /** Cumulative total energy */
  totalYieldKwh: number;
  totalGridImportKwh: number;
  totalGridExportKwh: number;
  /** Today's peak PV power in W */
  peakPowerTodayW: number;
  peakPowerTime?: string;
  /** Conditional battery telemetry — undefined when plant has no battery */
  battery?: BatteryData;
  /** Connected devices (Inverter, Meter, WiNet-S, Battery...) */
  devices: DeviceInfo[];
  /** Revenue (today / year / lifetime) and configured price per kWh */
  income?: PlantIncome;
  /** Number of currently active alarms */
  activeAlarmCount: number;
  /** Whether data came from Demo/Mock provider */
  isDemo: boolean;
}

export type StatsPeriod = 'day' | 'week' | 'month' | 'year' | 'total';

export interface ChartDataPoint {
  label: string;
  /** PV generation (kW for day curve, kWh for bar charts) */
  pv: number;
  /** Load / consumption (kW for day curve, kWh for bar charts) */
  load: number;
  /** Grid import (kWh or kW >= 0) */
  gridImport: number;
  /** Grid export (kWh or kW >= 0) */
  gridExport: number;
  /** Optional battery SOC % for day curve */
  batterySoc?: number;
}

export interface PeriodStats {
  period: StatsPeriod;
  dateKey: string; // YYYY-MM-DD | YYYY-MM | YYYY | total
  totalYieldKwh: number;
  totalLoadKwh: number;
  totalGridImportKwh: number;
  totalGridExportKwh: number;
  /** Whether consumption / grid exchange telemetry was available for this period */
  hasConsumptionData: boolean;
  /** % of produced PV energy consumed locally (0..100), undefined when consumption data is unavailable */
  selfConsumptionPercent?: number;
  /** % of total load covered by solar + battery (0..100), undefined when consumption data is unavailable */
  selfSufficiencyPercent?: number;
  peakPowerW: number;
  peakTimeLabel?: string;
  points: ChartDataPoint[];
}

export type AlarmSeverity = 'critical' | 'warning' | 'info';

export interface AlarmItem {
  id: string;
  plantId: string;
  deviceName: string;
  deviceSerial?: string;
  code: string;
  title: string;
  description?: string;
  severity: AlarmSeverity;
  active: boolean;
  startedAt: string; // ISO
  resolvedAt?: string; // ISO
}

/**
 * Compact shared snapshot written whenever fresh data or preferences change.
 * Prepared for v2 iOS WidgetKit (App Groups) & Android Widgets (SharedPreferences).
 */
export interface WidgetSnapshot {
  version: 1;
  language: ResolvedLanguage;
  theme: ThemeSetting;
  powerUnit: PowerUnitSetting;
  plantId: string;
  plantName: string;
  status: PlantStatus;
  updatedAt: string;
  pvPowerW: number;
  loadPowerW: number;
  gridPowerW: number;
  yieldTodayKwh: number;
  gridImportTodayKwh: number;
  gridExportTodayKwh: number;
  batterySocPercent?: number;
  batteryPowerW?: number;
  incomeToday?: number;
  incomeCurrency?: string;
  activeAlarmCount: number;
}
