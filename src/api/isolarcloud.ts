import {
  GATEWAY_URLS,
  OAUTH_WEB_URLS,
  type AlarmItem,
  type AlarmSeverity,
  type AuthCredentials,
  type AuthSession,
  type BatteryData,
  type ChartDataPoint,
  type DeviceInfo,
  type DeviceKind,
  type PeriodStats,
  type PlantRealtimeData,
  type PlantStatus,
  type PlantSummary,
  type SolarGateway,
  type StatsPeriod,
} from '@/types/solar';

export class ISolarCloudError extends Error {
  code?: string;
  isAuthError: boolean;

  constructor(message: string, code?: string, isAuthError = false) {
    super(message);
    this.name = 'ISolarCloudError';
    this.code = code;
    this.isAuthError = isAuthError;
  }
}

interface SungrowEnvelope<T = Record<string, unknown>> {
  result_code?: string | number;
  result_msg?: string;
  result_data?: T;
}

const AUTH_ERROR_CODES = new Set([
  'E00003',
  'E900',
  'E912',
  'E913',
  'E914',
  '10001',
  '10002',
  '10003',
  '401',
]);

function getBaseUrl(gateway: SolarGateway): string {
  return GATEWAY_URLS[gateway] ?? GATEWAY_URLS.eu;
}

export function buildOAuthAuthorizeUrl(params: {
  gateway: SolarGateway;
  appId: string;
  redirectUri: string;
}): string {
  const base = OAUTH_WEB_URLS[params.gateway] ?? OAUTH_WEB_URLS.eu;
  const cloudIdMap: Record<SolarGateway, string> = {
    cn: '1',
    intl: '2',
    eu: '3',
    au: '4',
  };
  const cloudId = cloudIdMap[params.gateway] ?? '3';
  const query = new URLSearchParams({
    cloudId,
    applicationId: params.appId.trim(),
    redirectUrl: params.redirectUri,
  });
  return `${base}?${query.toString()}`;
}

async function postSungrow<T>(
  gateway: SolarGateway,
  path: string,
  body: Record<string, unknown>,
  options: {
    secretKey: string;
    accessToken?: string;
    authMode?: 'openapi_v1' | 'oauth2';
    lang?: string;
  }
): Promise<T> {
  // OAuth 2.0 apps use /openapi/platform/*, while OpenAPI v1 (token) uses /openapi/*:
  // with v1 keys the /platform/ endpoints answer "E900 Unauthorized access".
  const resolvedPath =
    options.authMode === 'openapi_v1' ? path.replace('/openapi/platform/', '/openapi/') : path;
  const url = `${getBaseUrl(gateway)}${resolvedPath}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json;charset=UTF-8',
    'x-access-key': options.secretKey.trim(),
    sys_code: '207',
  };

  if (options.accessToken) {
    if (options.authMode === 'oauth2') {
      headers.Authorization = `Bearer ${options.accessToken}`;
    } else {
      headers.token = options.accessToken;
    }
  }

  const payload: Record<string, unknown> = {
    sys_code: '207',
    lang: options.lang ?? '_en_US',
    ...body,
  };

  if (options.accessToken && options.authMode === 'openapi_v1' && !payload.token) {
    payload.token = options.accessToken;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const isAuth = response.status === 401 || response.status === 403;
    throw new ISolarCloudError(
      `HTTP ${response.status}: ${response.statusText || 'Request failed'}`,
      String(response.status),
      isAuth
    );
  }

  const json = (await response.json()) as SungrowEnvelope<T>;
  const codeStr = json.result_code !== undefined ? String(json.result_code) : '';

  if (codeStr && codeStr !== '1' && codeStr !== '0' && codeStr !== '200') {
    const isAuth =
      AUTH_ERROR_CODES.has(codeStr) ||
      (json.result_msg ?? '').toLowerCase().includes('token');
    throw new ISolarCloudError(
      json.result_msg || `Sungrow API error (${codeStr})`,
      codeStr,
      isAuth
    );
  }

  return (json.result_data ?? ({} as T)) as T;
}

/**
 * Login using Sungrow OpenAPI v1 (AppKey + SecretKey + iSolarCloud credentials).
 */
export async function loginWithOpenApiV1(creds: AuthCredentials): Promise<AuthSession> {
  const data = await postSungrow<Record<string, unknown>>(
    creds.gateway,
    '/openapi/login',
    {
      appkey: creds.appKey.trim(),
      user_account: creds.userAccount?.trim() ?? '',
      user_password: creds.userPassword ?? '',
    },
    {
      secretKey: creds.secretKey,
      authMode: 'openapi_v1',
    }
  );

  const token = String(data.token ?? data.access_token ?? '');
  if (!token) {
    throw new ISolarCloudError(
      'Login succeeded but no token was returned by iSolarCloud.',
      'NO_TOKEN',
      true
    );
  }

  return {
    mode: 'openapi_v1',
    gateway: creds.gateway,
    accessToken: token,
    userId: data.user_id ? String(data.user_id) : undefined,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
}

/**
 * Exchange OAuth 2.0 authorization code for access_token & refresh_token.
 */
export async function exchangeOAuthCode(
  creds: AuthCredentials,
  code: string
): Promise<AuthSession> {
  const data = await postSungrow<Record<string, unknown>>(
    creds.gateway,
    '/openapi/apiManage/token',
    {
      appkey: creds.appKey.trim(),
      grant_type: 'authorization_code',
      code,
      redirect_url: creds.redirectUri ?? 'solarapp://oauth/callback',
    },
    {
      secretKey: creds.secretKey,
      authMode: 'oauth2',
    }
  );

  const accessToken = String(data.access_token ?? '');
  if (!accessToken) {
    throw new ISolarCloudError(
      'OAuth2 exchange did not return an access_token.',
      'NO_TOKEN',
      true
    );
  }

  const expiresInSec = Number(data.expires_in ?? 172800);
  return {
    mode: 'oauth2',
    gateway: creds.gateway,
    accessToken,
    refreshToken: data.refresh_token ? String(data.refresh_token) : undefined,
    expiresAt: Date.now() + expiresInSec * 1000,
  };
}

/**
 * Refresh OAuth 2.0 token or re-login for OpenAPI v1.
 */
export async function refreshAuthSession(
  creds: AuthCredentials,
  session: AuthSession
): Promise<AuthSession> {
  if (session.mode === 'openapi_v1') {
    const next = await loginWithOpenApiV1(creds);
    return { ...next, selectedPlantId: session.selectedPlantId };
  }

  if (session.mode === 'oauth2' && session.refreshToken) {
    const data = await postSungrow<Record<string, unknown>>(
      creds.gateway,
      '/openapi/apiManage/refreshToken',
      {
        appkey: creds.appKey.trim(),
        refresh_token: session.refreshToken,
      },
      {
        secretKey: creds.secretKey,
        authMode: 'oauth2',
      }
    );

    const accessToken = String(data.access_token ?? '');
    if (accessToken) {
      const expiresInSec = Number(data.expires_in ?? 172800);
      return {
        ...session,
        accessToken,
        refreshToken: data.refresh_token
          ? String(data.refresh_token)
          : session.refreshToken,
        expiresAt: Date.now() + expiresInSec * 1000,
      };
    }
  }

  throw new ISolarCloudError('Session expired. Please sign in again.', 'EXPIRED', true);
}

function toNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(',', '.').trim();
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (value && typeof value === 'object' && 'value' in (value as Record<string, unknown>)) {
    return toNum((value as Record<string, unknown>).value, fallback);
  }
  return fallback;
}

/** Like toNum but returns undefined for missing / "--" values. */
function toOptionalNum(value: unknown): number | undefined {
  const raw =
    value && typeof value === 'object' && 'value' in (value as Record<string, unknown>)
      ? (value as Record<string, unknown>).value
      : value;
  if (raw === null || raw === undefined || raw === '' || raw === '--') return undefined;
  const n = toNum(raw, Number.NaN);
  return Number.isFinite(n) ? n : undefined;
}

function readUnit(value: unknown): string | undefined {
  if (value && typeof value === 'object' && 'unit' in (value as Record<string, unknown>)) {
    const unit = String((value as Record<string, unknown>).unit ?? '').trim();
    return unit || undefined;
  }
  return undefined;
}

function parsePlantStatus(rawStatus: unknown, faultStatus?: unknown): PlantStatus {
  const fault = Number(faultStatus ?? 0);
  if (fault === 1 || fault === 2) return 'alarm';
  const s = String(rawStatus ?? '').toLowerCase();
  if (s === '0' || s.includes('off')) return 'offline';
  if (s === '2' || s.includes('fault') || s.includes('alarm')) return 'alarm';
  if (s.includes('standby')) return 'standby';
  return 'normal';
}

function classifyDeviceKind(deviceType: unknown, typeName: unknown): DeviceKind {
  const code = Number(deviceType ?? -1);
  const name = String(typeName ?? '').toLowerCase();
  if (code === 1 || code === 14 || name.includes('inverter')) return 'inverter';
  if (code === 7 || name.includes('meter')) return 'meter';
  if (code === 22 || name.includes('comm') || name.includes('winet') || name.includes('logger')) {
    return 'comm_module';
  }
  if (code === 43 || code === 13 || name.includes('battery') || name.includes('bms')) {
    return 'battery';
  }
  return 'other';
}

export async function fetchPowerStationList(
  creds: AuthCredentials,
  session: AuthSession
): Promise<PlantSummary[]> {
  const authMode = session.mode === 'oauth2' ? 'oauth2' : 'openapi_v1';
  const data = await postSungrow<Record<string, unknown>>(
    session.gateway,
    '/openapi/platform/getPowerStationList',
    {
      appkey: creds.appKey.trim(),
      curPage: 1,
      size: 50,
    },
    {
      secretKey: creds.secretKey,
      accessToken: session.accessToken,
      authMode,
    }
  );

  const rawList = (data.pageList ?? data.list ?? []) as Record<string, unknown>[];
  return rawList.map((item) => {
    const psType = Number(item.ps_type ?? 1);
    const hasBattery = psType === 4 || psType === 5 || Boolean(item.es_capacity);
    return {
      id: String(item.ps_id ?? ''),
      name: String(item.ps_name ?? 'Solar Plant'),
      status: parsePlantStatus(item.ps_status, item.ps_fault_status),
      installedPowerKw: toNum(item.total_capcity ?? item.installed_power ?? item.design_capacity, 0),
      location: item.ps_location ? String(item.ps_location) : undefined,
      currentPowerW: toNum(item.curr_power, 0),
      yieldTodayKwh: toNum(item.today_energy, 0),
      totalYieldKwh: toNum(item.total_energy, 0),
      hasBattery,
      hasMeter: true,
      income: {
        currency:
          readUnit(item.total_income) ?? readUnit(item.year_income) ?? readUnit(item.today_income) ?? 'EUR',
        today: toOptionalNum(item.today_income),
        year: toOptionalNum(item.year_income),
        total: toOptionalNum(item.total_income),
      },
    };
  });
}

export async function fetchDeviceList(
  creds: AuthCredentials,
  session: AuthSession,
  plantId: string
): Promise<DeviceInfo[]> {
  const authMode = session.mode === 'oauth2' ? 'oauth2' : 'openapi_v1';
  const data = await postSungrow<Record<string, unknown>>(
    session.gateway,
    '/openapi/platform/getDeviceList',
    {
      appkey: creds.appKey.trim(),
      ps_id: plantId,
      curPage: 1,
      size: 100,
    },
    {
      secretKey: creds.secretKey,
      accessToken: session.accessToken,
      authMode,
    }
  );

  const rawList = (data.pageList ?? data.list ?? []) as Record<string, unknown>[];
  return rawList.map((d) => {
    const rawType = Number(d.device_type);
    return {
      id: String(d.device_id ?? d.uuid ?? d.ps_key ?? ''),
      psKey: String(d.ps_key ?? ''),
      deviceType: Number.isFinite(rawType) ? rawType : undefined,
      name: String(d.device_name ?? d.type_name ?? 'Device'),
      serialNumber: String(d.device_sn ?? d.sn ?? ''),
      kind: classifyDeviceKind(d.device_type, d.type_name),
      status: parsePlantStatus(d.dev_status, d.dev_fault_status),
      model: d.device_model_code ? String(d.device_model_code) : undefined,
    };
  });
}

function readFirstNum(map: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    if (key in map) {
      const parsed = toOptionalNum(map[key]);
      if (parsed !== undefined) return parsed;
    }
  }
  return undefined;
}

function readFirstKwhFromWh(map: Record<string, unknown>, keys: string[]): number | undefined {
  const wh = readFirstNum(map, keys);
  return wh !== undefined ? Number((wh / 1000).toFixed(2)) : undefined;
}

const REALTIME_POINTS_BY_DEVICE_TYPE: Record<number, string[]> = {
  // String inverter: daily/total yield (Wh), active power (W)
  1: ['1', '2', '24'],
  // Smart meter: active power (W; negative = export), forward/reverse energy (Wh)
  7: ['8018', '8019', '8020', '8021', '8022', '8030', '8031', '56000', '56001', '56002', '56003', '56004'],
  // Plant virtual device: daily/total PV, grid import/export, load (Wh & W)
  11: ['83022', '83033', '83072', '83075', '83102', '83105', '83106', '83107', '83118', '83119', '83123', '83124'],
  // Hybrid / storage inverter + battery telemetry
  14: ['13001', '13002', '13003', '13009', '13119', '13126', '13141', '13142', '13143', '13150', '13174', '13199'],
  // Standalone battery / BMS
  43: ['13126', '13141', '13142', '13143', '13150', '13174'],
};

export async function fetchPlantRealtime(
  creds: AuthCredentials,
  session: AuthSession,
  plant: PlantSummary
): Promise<PlantRealtimeData> {
  const authMode = session.mode === 'oauth2' ? 'oauth2' : 'openapi_v1';

  const [detailRes, devices, alarms] = await Promise.all([
    postSungrow<Record<string, unknown>>(
      session.gateway,
      '/openapi/platform/getPowerStationDetail',
      {
        appkey: creds.appKey.trim(),
        ps_id: plant.id,
      },
      {
        secretKey: creds.secretKey,
        accessToken: session.accessToken,
        authMode,
      }
    ).catch(() => ({} as Record<string, unknown>)),
    fetchDeviceList(creds, session, plant.id).catch(() => [] as DeviceInfo[]),
    fetchFaultAlarms(creds, session, plant.id).catch(() => [] as AlarmItem[]),
  ]);

  // Sungrow getDeviceRealTimeData requires `device_type`, so group ps_keys by device_type
  // and include the plant virtual device (device_type=11) for aggregated load/import/export.
  const keysByType = new Map<number, string[]>();
  const addKey = (deviceType: number, psKey: string) => {
    if (!psKey || !(deviceType in REALTIME_POINTS_BY_DEVICE_TYPE)) return;
    const list = keysByType.get(deviceType) ?? [];
    if (!list.includes(psKey)) list.push(psKey);
    keysByType.set(deviceType, list);
  };

  for (const device of devices) {
    if (device.deviceType !== undefined) {
      addKey(device.deviceType, device.psKey);
    }
  }
  const plantPsKey =
    typeof detailRes.ps_key === 'string' && detailRes.ps_key.trim()
      ? detailRes.ps_key.trim()
      : `${plant.id}_11_0_0`;
  addKey(11, plantPsKey);

  const devicePointMap: Record<string, unknown> = {};
  if (keysByType.size > 0) {
    const realtimeResponses = await Promise.all(
      Array.from(keysByType.entries()).map(([deviceType, psKeyList]) =>
        postSungrow<Record<string, unknown>>(
          session.gateway,
          '/openapi/platform/getDeviceRealTimeData',
          {
            appkey: creds.appKey.trim(),
            device_type: deviceType,
            ps_key_list: psKeyList,
            point_id_list: REALTIME_POINTS_BY_DEVICE_TYPE[deviceType],
          },
          {
            secretKey: creds.secretKey,
            accessToken: session.accessToken,
            authMode,
          }
        ).catch(() => ({} as Record<string, unknown>))
      )
    );

    for (const realtimePoints of realtimeResponses) {
      const devicePointList = (realtimePoints.device_point_list ?? []) as Record<string, unknown>[];
      for (const entry of devicePointList) {
        const point = (entry.device_point ?? entry) as Record<string, unknown>;
        Object.assign(devicePointMap, point);
      }
    }
  }

  const pvPowerW =
    readFirstNum(devicePointMap, ['p83033', 'p24', 'p13003']) ??
    toNum(detailRes.curr_power, plant.currentPowerW);

  const meterPowerW = readFirstNum(devicePointMap, ['p8018', 'p56000', 'p13009']);
  const explicitLoadW = readFirstNum(devicePointMap, ['p83106', 'p13119']);

  // Battery detection — strictly conditional based on actual battery/hybrid telemetry or device list
  const hasBatteryDevice = devices.some((d) => d.kind === 'battery');
  const socRaw = readFirstNum(devicePointMap, ['p13141']);
  const batPowerRaw = readFirstNum(devicePointMap, ['p13126']);

  let battery: BatteryData | undefined;
  if (hasBatteryDevice || socRaw !== undefined) {
    const soc = Math.max(0, Math.min(100, socRaw ?? 0));
    const batW = batPowerRaw ?? 0;
    battery = {
      socPercent: soc,
      powerW: batW,
      state: batW > 20 ? 'charging' : batW < -20 ? 'discharging' : 'idle',
      sohPercent: readFirstNum(devicePointMap, ['p13142']),
      temperatureC: readFirstNum(devicePointMap, ['p13143']),
      dailyChargeKwh: readFirstKwhFromWh(devicePointMap, ['p13174']),
      dailyDischargeKwh: readFirstKwhFromWh(devicePointMap, ['p13150']),
    };
  }

  const gridPowerW =
    meterPowerW ??
    (explicitLoadW !== undefined && !battery ? explicitLoadW - pvPowerW : 0);
  const loadPowerW =
    explicitLoadW !== undefined
      ? Math.max(0, explicitLoadW)
      : Math.max(0, pvPowerW + gridPowerW - (battery?.powerW ?? 0));

  const yieldTodayKwh =
    readFirstKwhFromWh(devicePointMap, ['p83022', 'p1', 'p13001']) ??
    toNum(detailRes.today_energy, plant.yieldTodayKwh);

  const gridImportTodayKwh =
    readFirstKwhFromWh(devicePointMap, ['p83102', 'p8021', 'p56003']) ??
    toNum(detailRes.today_buy_energy, 0);
  const gridExportTodayKwh =
    readFirstKwhFromWh(devicePointMap, ['p83119', 'p83072', 'p8022', 'p56004']) ??
    toNum(detailRes.today_sell_energy, 0);

  const loadTodayKwh =
    readFirstKwhFromWh(devicePointMap, ['p83118']) ??
    Math.max(
      0,
      Number((yieldTodayKwh + gridImportTodayKwh - gridExportTodayKwh).toFixed(2))
    );

  const totalYieldKwh =
    readFirstKwhFromWh(devicePointMap, ['p83107', 'p2', 'p13002']) ??
    toNum(detailRes.total_energy, plant.totalYieldKwh);
  const totalGridImportKwh =
    readFirstKwhFromWh(devicePointMap, ['p83105', 'p8030', 'p8019', 'p56001']) ??
    toNum(detailRes.total_buy_energy, 0);
  const totalGridExportKwh =
    readFirstKwhFromWh(devicePointMap, ['p83075', 'p83123', 'p8031', 'p8020', 'p56002']) ??
    toNum(detailRes.total_sell_energy, 0);

  const activeAlarmCount = alarms.filter((a) => a.active).length;

  return {
    plantId: plant.id,
    plantName: String(detailRes.ps_name ?? plant.name),
    status: activeAlarmCount > 0 ? 'alarm' : parsePlantStatus(detailRes.ps_status ?? plant.status),
    updatedAt: new Date().toISOString(),
    pvPowerW: Math.max(0, pvPowerW),
    loadPowerW: Math.max(0, loadPowerW),
    gridPowerW,
    yieldTodayKwh,
    gridImportTodayKwh,
    gridExportTodayKwh,
    loadTodayKwh,
    totalYieldKwh,
    totalGridImportKwh,
    totalGridExportKwh,
    peakPowerTodayW: Math.max(pvPowerW, toNum(detailRes.max_power_today, pvPowerW)),
    battery,
    devices,
    income: {
      ...plant.income,
      currency: String(detailRes.param_income_unit_name ?? '') || plant.income?.currency || 'EUR',
      pricePerKwh: toOptionalNum(detailRes.ps_price_kwh),
    },
    activeAlarmCount,
    isDemo: false,
  };
}

async function fetchMinuteSeries(
  creds: AuthCredentials,
  session: AuthSession,
  authMode: 'openapi_v1' | 'oauth2',
  psKey: string,
  pointsParam: string,
  compactDate: string,
  throwIfAllFailed = false
): Promise<Record<string, unknown>[]> {
  // getDevicePointMinuteDataList rejects ranges longer than 3 hours
  // ("the query time interval exceeds the maximum limit"), so query the day in 3h windows.
  const windowStarts = [0, 3, 6, 9, 12, 15, 18, 21];
  const results = await Promise.allSettled(
    windowStarts.map((startHour) => {
      const from = String(startHour).padStart(2, '0');
      const to = String(startHour + 2).padStart(2, '0');
      return postSungrow<Record<string, unknown>>(
        session.gateway,
        '/openapi/platform/getDevicePointMinuteDataList',
        {
          appkey: creds.appKey.trim(),
          ps_key_list: [psKey],
          points: pointsParam,
          start_time_stamp: `${compactDate}${from}0000`,
          end_time_stamp: `${compactDate}${to}5500`,
          minute_interval: 60,
        },
        {
          secretKey: creds.secretKey,
          accessToken: session.accessToken,
          authMode,
        }
      );
    })
  );

  const fulfilled = results.filter(
    (r): r is PromiseFulfilledResult<Record<string, unknown>> => r.status === 'fulfilled'
  );
  if (fulfilled.length === 0) {
    if (throwIfAllFailed) {
      throw (results[0] as PromiseRejectedResult).reason;
    }
    return [];
  }

  return fulfilled
    .flatMap((r) => (r.value[psKey] ?? r.value.list ?? []) as Record<string, unknown>[])
    .sort((a, b) => String(a.time_stamp ?? '').localeCompare(String(b.time_stamp ?? '')));
}

async function fetchDayMonthYearNode(
  creds: AuthCredentials,
  session: AuthSession,
  authMode: 'openapi_v1' | 'oauth2',
  psKey: string,
  dataPoints: string,
  queryType: '1' | '2' | '3',
  startTime: string,
  endTime: string
): Promise<Record<string, unknown>> {
  const data = await postSungrow<Record<string, unknown>>(
    session.gateway,
    '/openapi/platform/getDevicePointsDayMonthYearDataList',
    {
      appkey: creds.appKey.trim(),
      ps_key_list: [psKey],
      data_point: dataPoints,
      query_type: queryType,
      start_time: startTime,
      end_time: endTime,
      data_type: '2',
    },
    {
      secretKey: creds.secretKey,
      accessToken: session.accessToken,
      authMode,
    }
  ).catch(() => ({} as Record<string, unknown>));

  return (data[psKey] ?? {}) as Record<string, unknown>;
}

function parseSeriesKwhMap(
  psNode: Record<string, unknown>,
  pointKeys: string[],
  tsLen: number,
  decimals = 1
): Map<string, number> {
  const map = new Map<string, number>();
  for (const key of pointKeys) {
    const rawArr = (psNode[key] ?? []) as Record<string, unknown>[];
    if (!Array.isArray(rawArr) || rawArr.length === 0) continue;
    for (const row of rawArr) {
      const ts = String(row.time_stamp ?? '').slice(0, tsLen);
      if (!ts || map.has(ts)) continue;
      // Rows look like { "2": "10500.0", time_stamp: "20261217" } — the value is keyed by data_type.
      const valueKey = Object.keys(row).find((k) => k !== 'time_stamp');
      const wh = toOptionalNum(row.value ?? (valueKey ? row[valueKey] : undefined));
      if (wh === undefined) continue;
      map.set(ts, Number((wh / 1000).toFixed(decimals)));
    }
  }
  return map;
}

function mergeKwhMaps(...maps: Map<string, number>[]): Map<string, number> {
  const merged = new Map<string, number>();
  for (const map of maps) {
    for (const [k, v] of map.entries()) {
      if (!merged.has(k)) merged.set(k, v);
    }
  }
  return merged;
}

export async function fetchPlantStats(
  creds: AuthCredentials,
  session: AuthSession,
  plant: PlantSummary,
  devices: DeviceInfo[],
  period: StatsPeriod,
  dateKey: string
): Promise<PeriodStats> {
  const authMode = session.mode === 'oauth2' ? 'oauth2' : 'openapi_v1';
  const inverter = devices.find((d) => d.kind === 'inverter') ?? devices[0];
  const meter = devices.find((d) => d.kind === 'meter');
  const inverterPsKey = inverter?.psKey ?? `${plant.id}_1_1_1`;
  const plantPsKey = `${plant.id}_11_0_0`;

  let points: ChartDataPoint[] = [];
  let hasConsumptionData = false;
  let totalYieldKwh = 0;
  let totalLoadKwh = 0;
  let totalGridImportKwh = 0;
  let totalGridExportKwh = 0;

  if (period === 'day') {
    const compactDate = dateKey.replace(/-/g, '');

    const [inverterSeries, plantSeries, meterSeries, dailyPlantNode, dailyMeterNode, dailyInvNode] =
      await Promise.all([
        fetchMinuteSeries(
          creds,
          session,
          authMode,
          inverterPsKey,
          'p24,p13003,p13119,p13009',
          compactDate,
          true
        ),
        fetchMinuteSeries(creds, session, authMode, plantPsKey, 'p83033,p83106', compactDate),
        meter?.psKey
          ? fetchMinuteSeries(creds, session, authMode, meter.psKey, 'p8018,p56000', compactDate)
          : Promise.resolve([] as Record<string, unknown>[]),
        fetchDayMonthYearNode(
          creds,
          session,
          authMode,
          plantPsKey,
          'p83022,p83118,p83102,p83119,p83072',
          '1',
          compactDate,
          compactDate
        ),
        meter?.psKey
          ? fetchDayMonthYearNode(
              creds,
              session,
              authMode,
              meter.psKey,
              'p8021,p8022,p56003,p56004',
              '1',
              compactDate,
              compactDate
            )
          : Promise.resolve({} as Record<string, unknown>),
        fetchDayMonthYearNode(
          creds,
          session,
          authMode,
          inverterPsKey,
          'p1',
          '1',
          compactDate,
          compactDate
        ),
      ]);

    // Merge hourly telemetry across inverter, plant virtual device (11), and smart meter (7)
    const buckets = new Map<string, Record<string, unknown>>();
    const ingest = (series: Record<string, unknown>[]) => {
      for (const item of series) {
        const ts = String(item.time_stamp ?? '');
        const hourKey = ts.length >= 10 ? ts.slice(0, 10) : ts;
        if (!hourKey) continue;
        const existing = buckets.get(hourKey) ?? { time_stamp: ts };
        for (const [k, v] of Object.entries(item)) {
          if (k === 'time_stamp') continue;
          if (toOptionalNum(v) !== undefined && existing[k] === undefined) {
            existing[k] = v;
          }
        }
        buckets.set(hourKey, existing);
      }
    };
    ingest(plantSeries);
    ingest(meterSeries);
    ingest(inverterSeries);

    let hasMinuteConsumption = false;
    const sortedKeys = Array.from(buckets.keys()).sort((a, b) => a.localeCompare(b));
    points = sortedKeys.map((hourKey) => {
      const item = buckets.get(hourKey) ?? {};
      const hh = hourKey.length >= 10 ? hourKey.slice(8, 10) : '00';
      const pvW = Math.max(0, readFirstNum(item, ['p83033', 'p24', 'p13003']) ?? 0);
      const explicitLoadW = readFirstNum(item, ['p83106', 'p13119']);
      const meterGridW = readFirstNum(item, ['p8018', 'p56000', 'p13009']);

      const pv = Number((pvW / 1000).toFixed(2));
      let load = 0;
      let gridImport = 0;
      let gridExport = 0;

      if (explicitLoadW !== undefined || meterGridW !== undefined) {
        hasMinuteConsumption = true;
        const gridW = meterGridW ?? explicitLoadW! - pvW;
        const loadW =
          explicitLoadW !== undefined ? Math.max(0, explicitLoadW) : Math.max(0, pvW + gridW);
        load = Number((loadW / 1000).toFixed(2));
        gridImport = Math.max(0, Number((gridW / 1000).toFixed(2)));
        gridExport = Math.max(0, Number((-gridW / 1000).toFixed(2)));
      }

      return {
        label: `${hh}:00`,
        pv,
        load,
        gridImport,
        gridExport,
      };
    });

    // Prefer exact daily energy counters (Wh -> kWh) over summed hourly power samples
    const dayYield =
      parseSeriesKwhMap(dailyPlantNode, ['p83022'], 8).get(compactDate) ??
      parseSeriesKwhMap(dailyInvNode, ['p1'], 8).get(compactDate);
    const dayImport =
      parseSeriesKwhMap(dailyPlantNode, ['p83102'], 8).get(compactDate) ??
      parseSeriesKwhMap(dailyMeterNode, ['p8021', 'p56003'], 8).get(compactDate);
    const dayExport =
      parseSeriesKwhMap(dailyPlantNode, ['p83119', 'p83072'], 8).get(compactDate) ??
      parseSeriesKwhMap(dailyMeterNode, ['p8022', 'p56004'], 8).get(compactDate);
    const dayLoad = parseSeriesKwhMap(dailyPlantNode, ['p83118'], 8).get(compactDate);

    const hasCounterConsumption =
      dayLoad !== undefined || dayImport !== undefined || dayExport !== undefined;
    hasConsumptionData = hasCounterConsumption || hasMinuteConsumption;

    totalYieldKwh = dayYield ?? Number(points.reduce((s, p) => s + p.pv, 0).toFixed(1));
    totalGridImportKwh =
      dayImport ??
      (hasMinuteConsumption ? Number(points.reduce((s, p) => s + p.gridImport, 0).toFixed(1)) : 0);
    totalGridExportKwh =
      dayExport ??
      (hasMinuteConsumption ? Number(points.reduce((s, p) => s + p.gridExport, 0).toFixed(1)) : 0);
    totalLoadKwh =
      dayLoad !== undefined
        ? dayLoad
        : dayImport !== undefined || dayExport !== undefined
          ? Math.max(0, Number((totalYieldKwh + totalGridImportKwh - totalGridExportKwh).toFixed(1)))
          : hasMinuteConsumption
            ? Number(points.reduce((s, p) => s + p.load, 0).toFixed(1))
            : 0;
  } else if (period === 'week') {
    const [yStr, mStr, dStr] = dateKey.split('-');
    const baseY = Number(yStr);
    const baseM = Number(mStr) - 1;
    const baseD = Number(dStr);
    const weekDates = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(baseY, baseM, baseD + i);
      const yy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      return { compact: `${yy}${mm}${dd}`, label: `${dd}.${mm}` };
    });

    const [invNode, plantNode, meterNode] = await Promise.all([
      fetchDayMonthYearNode(
        creds,
        session,
        authMode,
        inverterPsKey,
        'p1,p2',
        '1',
        weekDates[0].compact,
        weekDates[6].compact
      ),
      fetchDayMonthYearNode(
        creds,
        session,
        authMode,
        plantPsKey,
        'p83022,p83118,p83102,p83119,p83072',
        '1',
        weekDates[0].compact,
        weekDates[6].compact
      ),
      meter?.psKey
        ? fetchDayMonthYearNode(
            creds,
            session,
            authMode,
            meter.psKey,
            'p8021,p8022,p56003,p56004',
            '1',
            weekDates[0].compact,
            weekDates[6].compact
          )
        : Promise.resolve({} as Record<string, unknown>),
    ]);

    const pvMap = mergeKwhMaps(
      parseSeriesKwhMap(plantNode, ['p83022'], 8),
      parseSeriesKwhMap(invNode, ['p1'], 8)
    );
    const loadMap = parseSeriesKwhMap(plantNode, ['p83118'], 8);
    const importMap = mergeKwhMaps(
      parseSeriesKwhMap(plantNode, ['p83102'], 8),
      parseSeriesKwhMap(meterNode, ['p8021', 'p56003'], 8)
    );
    const exportMap = mergeKwhMaps(
      parseSeriesKwhMap(plantNode, ['p83119', 'p83072'], 8),
      parseSeriesKwhMap(meterNode, ['p8022', 'p56004'], 8)
    );

    hasConsumptionData = loadMap.size > 0 || importMap.size > 0 || exportMap.size > 0;

    points = weekDates.map(({ compact, label }) => {
      const pv = pvMap.get(compact) ?? 0;
      const gridImport = importMap.get(compact) ?? 0;
      const gridExport = exportMap.get(compact) ?? 0;
      const explicitLoad = loadMap.get(compact);
      const load =
        explicitLoad !== undefined
          ? explicitLoad
          : importMap.has(compact) || exportMap.has(compact)
            ? Math.max(0, Number((pv + gridImport - gridExport).toFixed(1)))
            : 0;
      return {
        label,
        pv,
        load,
        gridImport,
        gridExport,
      };
    });

    totalYieldKwh = Number(points.reduce((s, p) => s + p.pv, 0).toFixed(1));
    totalLoadKwh = Number(points.reduce((s, p) => s + p.load, 0).toFixed(1));
    totalGridImportKwh = Number(points.reduce((s, p) => s + p.gridImport, 0).toFixed(1));
    totalGridExportKwh = Number(points.reduce((s, p) => s + p.gridExport, 0).toFixed(1));
  } else {
    const queryType: '1' | '2' | '3' = period === 'month' ? '1' : period === 'year' ? '2' : '3';
    const tsLen = period === 'month' ? 8 : period === 'year' ? 6 : 4;
    const compact = dateKey.replace(/-/g, '');
    const startTime =
      period === 'month' ? `${compact}01` : period === 'year' ? `${compact}01` : '2020';
    const endTime =
      period === 'month'
        ? `${compact}31`
        : period === 'year'
          ? `${compact}12`
          : String(new Date().getFullYear());

    const [invNode, plantNode, meterNode] = await Promise.all([
      fetchDayMonthYearNode(
        creds,
        session,
        authMode,
        inverterPsKey,
        'p1,p2',
        queryType,
        startTime,
        endTime
      ),
      fetchDayMonthYearNode(
        creds,
        session,
        authMode,
        plantPsKey,
        'p83022,p83118,p83102,p83119,p83072',
        queryType,
        startTime,
        endTime
      ),
      meter?.psKey
        ? fetchDayMonthYearNode(
            creds,
            session,
            authMode,
            meter.psKey,
            'p8021,p8022,p56003,p56004',
            queryType,
            startTime,
            endTime
          )
        : Promise.resolve({} as Record<string, unknown>),
    ]);

    // p1 / p83022 = period yield (Wh); p2 is cumulative total and must not be summed.
    const pvMap = mergeKwhMaps(
      parseSeriesKwhMap(plantNode, ['p83022'], tsLen),
      parseSeriesKwhMap(invNode, ['p1'], tsLen)
    );
    const loadMap = parseSeriesKwhMap(plantNode, ['p83118'], tsLen);
    const importMap = mergeKwhMaps(
      parseSeriesKwhMap(plantNode, ['p83102'], tsLen),
      parseSeriesKwhMap(meterNode, ['p8021', 'p56003'], tsLen)
    );
    const exportMap = mergeKwhMaps(
      parseSeriesKwhMap(plantNode, ['p83119', 'p83072'], tsLen),
      parseSeriesKwhMap(meterNode, ['p8022', 'p56004'], tsLen)
    );

    hasConsumptionData = loadMap.size > 0 || importMap.size > 0 || exportMap.size > 0;

    const allTimestamps = Array.from(
      new Set([...pvMap.keys(), ...loadMap.keys(), ...importMap.keys(), ...exportMap.keys()])
    ).sort((a, b) => a.localeCompare(b));

    points = allTimestamps.map((ts) => {
      const label =
        period === 'month' ? ts.slice(-2) : period === 'year' ? ts.slice(-2) : ts.slice(0, 4);
      const pv = pvMap.get(ts) ?? 0;
      const gridImport = importMap.get(ts) ?? 0;
      const gridExport = exportMap.get(ts) ?? 0;
      const explicitLoad = loadMap.get(ts);
      const load =
        explicitLoad !== undefined
          ? explicitLoad
          : importMap.has(ts) || exportMap.has(ts)
            ? Math.max(0, Number((pv + gridImport - gridExport).toFixed(1)))
            : 0;
      return {
        label,
        pv,
        load,
        gridImport,
        gridExport,
      };
    });

    totalYieldKwh = Number(points.reduce((s, p) => s + p.pv, 0).toFixed(1));
    totalLoadKwh = Number(points.reduce((s, p) => s + p.load, 0).toFixed(1));
    totalGridImportKwh = Number(points.reduce((s, p) => s + p.gridImport, 0).toFixed(1));
    totalGridExportKwh = Number(points.reduce((s, p) => s + p.gridExport, 0).toFixed(1));
  }

  const selfConsumed = Math.max(0, totalYieldKwh - totalGridExportKwh);
  const selfConsumptionPercent = hasConsumptionData
    ? totalYieldKwh > 0
      ? Math.min(100, Math.round((selfConsumed / totalYieldKwh) * 100))
      : 0
    : undefined;
  const selfSufficiencyPercent = hasConsumptionData
    ? totalLoadKwh > 0
      ? Math.min(100, Math.round((selfConsumed / totalLoadKwh) * 100))
      : 0
    : undefined;
  const peakPoint = points.reduce(
    (best, p) => (p.pv > best.pv ? p : best),
    { label: '', pv: 0 } as { label: string; pv: number }
  );

  return {
    period,
    dateKey,
    totalYieldKwh,
    totalLoadKwh,
    totalGridImportKwh,
    totalGridExportKwh,
    hasConsumptionData,
    selfConsumptionPercent,
    selfSufficiencyPercent,
    peakPowerW: period === 'day' ? Math.round(peakPoint.pv * 1000) : 0,
    peakTimeLabel: period === 'day' ? peakPoint.label : undefined,
    points,
  };
}

function mapSeverity(level: unknown): AlarmSeverity {
  const num = Number(level ?? 2);
  if (num === 1 || num === 4) return 'critical';
  if (num === 2) return 'warning';
  return 'info';
}

export async function fetchFaultAlarms(
  creds: AuthCredentials,
  session: AuthSession,
  plantId: string
): Promise<AlarmItem[]> {
  const authMode = session.mode === 'oauth2' ? 'oauth2' : 'openapi_v1';
  const data = await postSungrow<Record<string, unknown>>(
    session.gateway,
    '/openapi/platform/getFaultAlarmInfo',
    {
      appkey: creds.appKey.trim(),
      ps_id: plantId,
      curPage: 1,
      size: 50,
    },
    {
      secretKey: creds.secretKey,
      accessToken: session.accessToken,
      authMode,
    }
  );

  const list = (data.pageList ?? data.list ?? []) as Record<string, unknown>[];
  return list.map((item, idx) => {
    const processStatus = Number(item.process_status ?? item.status ?? 0);
    const active = processStatus === 0 || processStatus === 8;
    return {
      id: String(item.fault_id ?? item.id ?? `alm-${idx}`),
      plantId,
      deviceName: String(item.device_name ?? item.type_name ?? 'Inverter'),
      deviceSerial: item.device_sn ? String(item.device_sn) : undefined,
      code: String(item.fault_code ?? item.alarm_code ?? '--'),
      title: String(item.fault_name ?? item.alarm_name ?? 'System Fault'),
      description: item.fault_desc ? String(item.fault_desc) : undefined,
      severity: mapSeverity(item.fault_level),
      active,
      startedAt: item.create_time
        ? new Date(String(item.create_time).replace(' ', 'T')).toISOString()
        : new Date().toISOString(),
      resolvedAt: item.over_time
        ? new Date(String(item.over_time).replace(' ', 'T')).toISOString()
        : undefined,
    };
  });
}
