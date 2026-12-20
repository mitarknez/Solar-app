import type {
  AlarmItem,
  BatteryData,
  ChartDataPoint,
  DeviceInfo,
  PeriodStats,
  PlantRealtimeData,
  PlantSummary,
  StatsPeriod,
} from '@/types/solar';

const DEMO_PLANT_ID = 'demo-plant-1';

export function getDemoPlants(includeBattery = false): PlantSummary[] {
  return [
    {
      id: DEMO_PLANT_ID,
      name: 'Kućna elektrana (Demo)',
      status: 'normal',
      installedPowerKw: 6.6,
      location: 'Srbija (EU Gateway)',
      timezone: 'Europe/Belgrade',
      currentPowerW: getCurrentSolarWatts(),
      yieldTodayKwh: 19.4,
      totalYieldKwh: 3842.6,
      hasBattery: includeBattery,
      hasMeter: true,
      income: { currency: 'EUR', today: 0.84, year: 162.4, total: 230.6, pricePerKwh: 0.06 },
    },
  ];
}

function getCurrentSolarWatts(): number {
  const hour = new Date().getHours() + new Date().getMinutes() / 60;
  // Bell curve between 6:30 and 18:30; 0 at night
  if (hour < 6.5 || hour > 18.5) return 0;
  const normalized = Math.sin(((hour - 6.5) / 12) * Math.PI);
  return Math.round(normalized * 4850);
}

export function getDemoRealtime(includeBattery = false): PlantRealtimeData {
  const now = new Date();
  const pvPowerW = getCurrentSolarWatts();
  const loadPowerW = pvPowerW > 0 ? 1420 : 680;

  let battery: BatteryData | undefined;
  let gridPowerW = loadPowerW - pvPowerW;

  if (includeBattery) {
    const isDay = pvPowerW > loadPowerW;
    const batteryPowerW = isDay ? Math.min(2200, pvPowerW - loadPowerW) : -Math.min(loadPowerW, 650);
    gridPowerW = loadPowerW - pvPowerW + batteryPowerW;
    battery = {
      socPercent: isDay ? 78 : 54,
      powerW: batteryPowerW,
      state: batteryPowerW > 20 ? 'charging' : batteryPowerW < -20 ? 'discharging' : 'idle',
      estimatedHoursRemaining: isDay ? 1.4 : 6.2,
      temperatureC: 24.5,
      sohPercent: 99,
      dailyChargeKwh: 7.4,
      dailyDischargeKwh: 4.1,
    };
  }

  const devices: DeviceInfo[] = [
    {
      id: 'dev-inv-1',
      psKey: `${DEMO_PLANT_ID}_1_1_1`,
      name: 'Inverter1',
      serialNumber: 'DEMO-INV-01',
      kind: 'inverter',
      status: 'normal',
      model: 'SG6.0RT',
    },
    {
      id: 'dev-meter-1',
      psKey: `${DEMO_PLANT_ID}_7_1_1`,
      name: 'Meter1',
      serialNumber: 'DEMO-MTR-01',
      kind: 'meter',
      status: 'normal',
      model: 'DTSU666',
    },
    {
      id: 'dev-comm-1',
      psKey: `${DEMO_PLANT_ID}_22_1_1`,
      name: 'Communication Module1',
      serialNumber: 'DEMO-WINET-01',
      kind: 'comm_module',
      status: 'normal',
      model: 'WiNet-S',
    },
  ];

  if (includeBattery) {
    devices.push({
      id: 'dev-bat-1',
      psKey: `${DEMO_PLANT_ID}_14_1_1`,
      name: 'Battery1',
      serialNumber: 'DEMO-SBR-096',
      kind: 'battery',
      status: 'normal',
      model: 'SBR096',
    });
  }

  return {
    plantId: DEMO_PLANT_ID,
    plantName: 'Kućna elektrana (Demo)',
    status: 'normal',
    updatedAt: now.toISOString(),
    pvPowerW,
    loadPowerW,
    gridPowerW,
    yieldTodayKwh: 19.4,
    gridImportTodayKwh: 4.8,
    gridExportTodayKwh: 9.1,
    loadTodayKwh: 15.1,
    totalYieldKwh: 3842.6,
    totalGridImportKwh: 1412.9,
    totalGridExportKwh: 2022.2,
    peakPowerTodayW: 4920,
    peakPowerTime: '12:45',
    battery,
    devices,
    activeAlarmCount: 0,
    income: { currency: 'EUR', today: 0.84, year: 162.4, total: 230.6, pricePerKwh: 0.06 },
    isDemo: true,
  };
}

export function getDemoStats(period: StatsPeriod, dateKey: string): PeriodStats {
  let points: ChartDataPoint[] = [];

  if (period === 'day') {
    const hours = ['00', '02', '04', '06', '08', '10', '12', '14', '16', '18', '20', '22'];
    const pvCurve = [0, 0, 0, 0.1, 1.4, 3.6, 4.9, 4.2, 2.3, 0.4, 0, 0];
    const loadCurve = [0.4, 0.35, 0.35, 0.6, 1.3, 1.8, 2.1, 1.6, 1.5, 2.2, 1.9, 0.8];

    points = hours.map((h, i) => {
      const pv = pvCurve[i];
      const load = loadCurve[i];
      return {
        label: `${h}:00`,
        pv,
        load,
        gridImport: Math.max(0, Number((load - pv).toFixed(2))),
        gridExport: Math.max(0, Number((pv - load).toFixed(2))),
      };
    });
  } else if (period === 'week') {
    const seed = dateKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const pvBase = [18.2, 22.6, 14.5, 24.1, 20.8, 16.3, 19.4];
    const loadBase = [14.2, 13.8, 15.6, 14.9, 16.1, 18.4, 15.1];
    points = pvBase.map((basePv, idx) => {
      const variance = ((seed + idx * 7) % 5) - 2;
      const pv = Number(Math.max(4, basePv + variance * 0.9).toFixed(1));
      const load = Number(Math.max(6, loadBase[idx] + variance * 0.4).toFixed(1));
      const gridExport = Number(Math.max(0, pv - load * 0.6).toFixed(1));
      const gridImport = Number(Math.max(0, load - (pv - gridExport)).toFixed(1));
      return {
        label: String(idx + 1),
        pv,
        load,
        gridImport,
        gridExport,
      };
    });
  } else if (period === 'month') {
    const days = 15;
    points = Array.from({ length: days }, (_, idx) => {
      const dayNum = idx * 2 + 1;
      const pv = Number((12 + Math.sin(idx * 0.7) * 8 + (idx % 3) * 1.6).toFixed(1));
      const load = Number((13 + Math.cos(idx * 0.5) * 3.2).toFixed(1));
      const gridExport = Number(Math.max(0, pv - load * 0.6).toFixed(1));
      const gridImport = Number(Math.max(0, load - (pv - gridExport)).toFixed(1));
      return {
        label: String(dayNum),
        pv,
        load,
        gridImport,
        gridExport,
      };
    });
  } else if (period === 'year') {
    const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
    const pvVals = [180, 260, 440, 560, 710, 820, 890, 810, 620, 410, 230, 165];
    const loadVals = [490, 430, 410, 380, 360, 420, 460, 450, 390, 410, 470, 520];
    points = months.map((m, i) => {
      const pv = pvVals[i];
      const load = loadVals[i];
      const selfUsed = Math.min(pv, load * 0.58);
      return {
        label: m,
        pv,
        load,
        gridExport: Math.round(Math.max(0, pv - selfUsed)),
        gridImport: Math.round(Math.max(0, load - selfUsed)),
      };
    });
  } else {
    const years = ['2024', '2025', '2026'];
    const pvVals = [4920, 6140, 5880];
    const loadVals = [5120, 5290, 4980];
    points = years.map((y, i) => {
      const pv = pvVals[i];
      const load = loadVals[i];
      const selfUsed = Math.min(pv, load * 0.56);
      return {
        label: y,
        pv,
        load,
        gridExport: Math.round(Math.max(0, pv - selfUsed)),
        gridImport: Math.round(Math.max(0, load - selfUsed)),
      };
    });
  }

  const totalYieldKwh =
    period === 'day'
      ? 19.4
      : Number(points.reduce((acc, p) => acc + p.pv, 0).toFixed(1));
  const totalLoadKwh =
    period === 'day'
      ? 15.1
      : Number(points.reduce((acc, p) => acc + p.load, 0).toFixed(1));
  const totalGridExportKwh =
    period === 'day'
      ? 9.1
      : Number(points.reduce((acc, p) => acc + p.gridExport, 0).toFixed(1));
  const totalGridImportKwh =
    period === 'day'
      ? 4.8
      : Number(points.reduce((acc, p) => acc + p.gridImport, 0).toFixed(1));

  const selfConsumed = Math.max(0, totalYieldKwh - totalGridExportKwh);
  const selfConsumptionPercent =
    totalYieldKwh > 0 ? Math.round((selfConsumed / totalYieldKwh) * 100) : 0;
  const selfSufficiencyPercent =
    totalLoadKwh > 0 ? Math.round((selfConsumed / totalLoadKwh) * 100) : 0;

  return {
    period,
    dateKey,
    totalYieldKwh,
    totalLoadKwh,
    totalGridImportKwh,
    totalGridExportKwh,
    hasConsumptionData: true,
    selfConsumptionPercent: Math.min(100, selfConsumptionPercent),
    selfSufficiencyPercent: Math.min(100, selfSufficiencyPercent),
    peakPowerW: 4920,
    peakTimeLabel: '12:45',
    points,
  };
}

export function getDemoAlarms(): AlarmItem[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  return [
    {
      id: 'alm-demo-1',
      plantId: DEMO_PLANT_ID,
      deviceName: 'Inverter1',
      deviceSerial: 'DEMO-INV-01',
      code: '002',
      title: 'Grid Overvoltage / Prenapon mreže',
      description: 'Phase voltage briefly exceeded 253 V threshold.',
      severity: 'warning',
      active: false,
      startedAt: new Date(now - 3 * dayMs).toISOString(),
      resolvedAt: new Date(now - 3 * dayMs + 14 * 60 * 1000).toISOString(),
    },
    {
      id: 'alm-demo-2',
      plantId: DEMO_PLANT_ID,
      deviceName: 'Communication Module1',
      deviceSerial: 'DEMO-WINET-01',
      code: '514',
      title: 'WLAN Signal Interrupted / Prekid Wi-Fi veze',
      description: 'WiNet-S temporarily lost Wi-Fi connection and reconnected automatically.',
      severity: 'info',
      active: false,
      startedAt: new Date(now - 9 * dayMs).toISOString(),
      resolvedAt: new Date(now - 9 * dayMs + 6 * 60 * 1000).toISOString(),
    },
  ];
}
