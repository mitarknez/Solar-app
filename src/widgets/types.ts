import { formatMoney } from '@/i18n';
import type { WidgetSnapshot } from '@/types/solar';

export interface SolarWidgetProps {
  hasData: boolean;
  plantName: string;
  updatedLabel: string;
  status: 'normal' | 'alarm' | 'offline' | 'standby';
  theme: 'system' | 'light' | 'dark';
  pvPower: string;
  loadPower: string;
  gridPower: string;
  pvActive: boolean;
  loadActive: boolean;
  gridDirection: 'export' | 'import' | 'idle';
  yieldToday: string;
  exportToday: string;
  importToday: string;
  incomeToday: string;
  labelSolar: string;
  labelHome: string;
  labelGrid: string;
  labelToday: string;
  labelExport: string;
  labelImport: string;
  labelNoData: string;
  activeAlarmCount: number;
}

export const EMPTY_WIDGET_PROPS: SolarWidgetProps = {
  hasData: false,
  plantName: 'Solar Monitor',
  updatedLabel: '--:--',
  status: 'standby',
  theme: 'system',
  pvPower: '0.00 kW',
  loadPower: '0.00 kW',
  gridPower: '0.00 kW',
  pvActive: false,
  loadActive: false,
  gridDirection: 'idle',
  yieldToday: '0.0 kWh',
  exportToday: '0.0 kWh',
  importToday: '0.0 kWh',
  incomeToday: '',
  labelSolar: 'Paneli',
  labelHome: 'Kuća',
  labelGrid: 'Mreža',
  labelToday: 'Danas',
  labelExport: 'Izvoz',
  labelImport: 'Uvoz',
  labelNoData: 'Otvorite aplikaciju',
  activeAlarmCount: 0,
};

function formatPowerValue(watts: number, unit: 'auto' | 'kw'): string {
  const abs = Math.abs(watts);
  if (unit === 'auto' && abs < 1000) {
    return `${Math.round(abs)} W`;
  }
  const kw = abs / 1000;
  return `${kw.toFixed(kw >= 10 ? 1 : 2)} kW`;
}

function formatKwhValue(kwh: number): string {
  if (!Number.isFinite(kwh)) return '0.0 kWh';
  return `${kwh.toFixed(kwh >= 100 ? 0 : 1)} kWh`;
}

function formatUpdatedTime(iso?: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatSnapshotToWidgetProps(snapshot: WidgetSnapshot | null): SolarWidgetProps {
  if (!snapshot) {
    return EMPTY_WIDGET_PROPS;
  }

  const isSr = snapshot.language === 'sr';
  const gridDirection: SolarWidgetProps['gridDirection'] =
    snapshot.gridPowerW < -20 ? 'export' : snapshot.gridPowerW > 20 ? 'import' : 'idle';

  const labelGrid =
    gridDirection === 'export'
      ? isSr
        ? 'Izvoz'
        : 'Export'
      : gridDirection === 'import'
        ? isSr
          ? 'Uvoz'
          : 'Import'
        : isSr
          ? 'Mreža'
          : 'Grid';

  return {
    hasData: true,
    plantName: snapshot.plantName || 'Solar Monitor',
    updatedLabel: formatUpdatedTime(snapshot.updatedAt),
    status: snapshot.status,
    theme: snapshot.theme,
    pvPower: formatPowerValue(snapshot.pvPowerW, snapshot.powerUnit),
    loadPower: formatPowerValue(snapshot.loadPowerW, snapshot.powerUnit),
    gridPower: formatPowerValue(snapshot.gridPowerW, snapshot.powerUnit),
    pvActive: snapshot.pvPowerW > 10,
    loadActive: snapshot.loadPowerW > 10,
    gridDirection,
    yieldToday: formatKwhValue(snapshot.yieldTodayKwh),
    exportToday: formatKwhValue(snapshot.gridExportTodayKwh),
    importToday: formatKwhValue(snapshot.gridImportTodayKwh),
    incomeToday:
      snapshot.incomeToday !== undefined
        ? formatMoney(
            snapshot.incomeToday,
            snapshot.incomeCurrency || 'EUR',
            snapshot.language
          )
        : '',
    labelSolar: isSr ? 'Paneli' : 'Solar',
    labelHome: isSr ? 'Kuća' : 'Home',
    labelGrid,
    labelToday: isSr ? 'Danas' : 'Today',
    labelExport: isSr ? 'Izvoz' : 'Export',
    labelImport: isSr ? 'Uvoz' : 'Import',
    labelNoData: isSr ? 'Otvorite aplikaciju' : 'Open app to sync',
    activeAlarmCount: snapshot.activeAlarmCount,
  };
}
