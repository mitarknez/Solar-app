import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { usePreferences } from '@/context/PreferencesContext';
import { formatEnergy, formatNumber, formatPercent, formatPower } from '@/i18n';
import type { BatteryData } from '@/types/solar';

interface Props {
  battery: BatteryData;
}

export function BatteryCard({ battery }: Props) {
  const { t } = useTranslation();
  const { palette, resolvedLanguage, powerUnit } = usePreferences();

  const soc = Math.max(0, Math.min(100, battery.socPercent));
  const barColor =
    soc <= 20 ? palette.danger : soc <= 40 ? palette.warning : palette.battery;

  const stateLabel =
    battery.state === 'charging'
      ? t('dashboard.batterySection.charging')
      : battery.state === 'discharging'
        ? t('dashboard.batterySection.discharging')
        : t('dashboard.batterySection.idle');

  const etaLabel =
    battery.estimatedHoursRemaining !== undefined
      ? battery.state === 'charging'
        ? t('dashboard.batterySection.etaCharging', {
            hours: formatNumber(battery.estimatedHoursRemaining, resolvedLanguage, 1),
          })
        : battery.state === 'discharging'
          ? t('dashboard.batterySection.etaDischarging', {
              hours: formatNumber(battery.estimatedHoursRemaining, resolvedLanguage, 1),
            })
          : null
      : null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={[styles.iconBadge, { backgroundColor: palette.batterySoft }]}>
            <Ionicons name="battery-charging" size={18} color={palette.battery} />
          </View>
          <Text style={[styles.title, { color: palette.text }]}>
            {t('dashboard.batterySection.title')}
          </Text>
        </View>
        <View style={[styles.statePill, { backgroundColor: palette.batterySoft }]}>
          <Text style={[styles.stateText, { color: palette.battery }]}>{stateLabel}</Text>
        </View>
      </View>

      <View style={styles.mainRow}>
        <Text style={[styles.socValue, { color: palette.text }]}>
          {formatPercent(soc, resolvedLanguage)}
        </Text>
        <View style={styles.rightStats}>
          <Text style={[styles.powerText, { color: palette.text }]}>
            {battery.powerW > 0 ? '+' : ''}
            {formatPower(battery.powerW, resolvedLanguage, powerUnit)}
          </Text>
          {etaLabel && (
            <Text style={[styles.etaText, { color: palette.textSecondary }]}>{etaLabel}</Text>
          )}
        </View>
      </View>

      {/* Charge bar */}
      <View style={[styles.track, { backgroundColor: palette.surfaceElevated }]}>
        <View style={[styles.fill, { width: `${soc}%`, backgroundColor: barColor }]} />
      </View>

      {/* Secondary metrics */}
      <View style={styles.metaGrid}>
        {battery.dailyChargeKwh !== undefined && (
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>
              {t('dashboard.batterySection.dailyCharge')}
            </Text>
            <Text style={[styles.metaValue, { color: palette.text }]}>
              {formatEnergy(battery.dailyChargeKwh, resolvedLanguage)}
            </Text>
          </View>
        )}
        {battery.dailyDischargeKwh !== undefined && (
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>
              {t('dashboard.batterySection.dailyDischarge')}
            </Text>
            <Text style={[styles.metaValue, { color: palette.text }]}>
              {formatEnergy(battery.dailyDischargeKwh, resolvedLanguage)}
            </Text>
          </View>
        )}
        {battery.sohPercent !== undefined && (
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>
              {t('dashboard.batterySection.soh')}
            </Text>
            <Text style={[styles.metaValue, { color: palette.text }]}>
              {formatPercent(battery.sohPercent, resolvedLanguage)}
            </Text>
          </View>
        )}
        {battery.temperatureC !== undefined && (
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>
              {t('dashboard.batterySection.temp')}
            </Text>
            <Text style={[styles.metaValue, { color: palette.text }]}>
              {formatNumber(battery.temperatureC, resolvedLanguage, 1)} °C
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  statePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stateText: {
    fontSize: 12,
    fontWeight: '600',
  },
  mainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  socValue: {
    fontSize: 32,
    fontWeight: '800',
  },
  rightStats: {
    alignItems: 'flex-end',
  },
  powerText: {
    fontSize: 17,
    fontWeight: '700',
  },
  etaText: {
    fontSize: 12,
    marginTop: 2,
  },
  track: {
    height: 10,
    borderRadius: 6,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 6,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 4,
  },
  metaItem: {
    minWidth: '45%',
    flex: 1,
  },
  metaLabel: {
    fontSize: 12,
  },
  metaValue: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
});
