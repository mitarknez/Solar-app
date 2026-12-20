import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DonutGauge, EnergyChart } from '@/components/solar/EnergyCharts';
import { usePreferences } from '@/context/PreferencesContext';
import { usePlantRealtime, usePlantStats } from '@/hooks/useSolarData';
import { formatEnergy, formatMoney, formatPower, getLocaleTag } from '@/i18n';
import type { StatsPeriod } from '@/types/solar';

const PERIODS: StatsPeriod[] = ['day', 'week', 'month', 'year', 'total'];

function getWeekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function buildDateKey(period: StatsPeriod, date: Date): string {
  const target = period === 'week' ? getWeekStart(date) : date;
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  if (period === 'day' || period === 'week') return `${y}-${m}-${d}`;
  if (period === 'month') return `${y}-${m}`;
  if (period === 'year') return String(y);
  return 'total';
}

function shiftDate(period: StatsPeriod, base: Date, delta: number): Date {
  const next = new Date(base);
  if (period === 'day') next.setDate(next.getDate() + delta);
  else if (period === 'week') next.setDate(next.getDate() + delta * 7);
  else if (period === 'month') next.setMonth(next.getMonth() + delta);
  else if (period === 'year') next.setFullYear(next.getFullYear() + delta);
  return next;
}

export default function StatsScreen() {
  const { t } = useTranslation();
  const { palette, resolvedLanguage, powerUnit } = usePreferences();

  const [period, setPeriod] = useState<StatsPeriod>('day');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());

  const dateKey = useMemo(() => buildDateKey(period, cursorDate), [period, cursorDate]);
  const { data, isLoading, isRefetching, refetch } = usePlantStats(period, dateKey);
  const income = usePlantRealtime().data?.income;

  // Same formula iSolarCloud web uses for "Net revenue": (production − consumption) × price
  const netRevenue =
    data && data.hasConsumptionData && income?.pricePerKwh !== undefined
      ? (data.totalYieldKwh - data.totalLoadKwh) * income.pricePerKwh
      : undefined;

  const canGoForward = useMemo(() => {
    if (period === 'total') return false;
    const todayKey = buildDateKey(period, new Date());
    return dateKey < todayKey;
  }, [period, dateKey]);

  const dateLabel = useMemo(() => {
    if (period === 'total') return t('stats.periods.total');
    const locale = getLocaleTag(resolvedLanguage);
    try {
      if (period === 'day') {
        return new Intl.DateTimeFormat(locale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(cursorDate);
      }
      if (period === 'week') {
        const start = getWeekStart(cursorDate);
        const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
        const sameYear = start.getFullYear() === end.getFullYear();
        const startText = new Intl.DateTimeFormat(locale, {
          day: '2-digit',
          month: 'short',
          ...(sameYear ? {} : { year: 'numeric' }),
        }).format(start);
        const endText = new Intl.DateTimeFormat(locale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(end);
        return `${startText} – ${endText}`;
      }
      if (period === 'month') {
        return new Intl.DateTimeFormat(locale, {
          month: 'long',
          year: 'numeric',
        }).format(cursorDate);
      }
      return String(cursorDate.getFullYear());
    } catch {
      return dateKey;
    }
  }, [period, cursorDate, resolvedLanguage, t, dateKey]);

  const chartPoints = useMemo(() => {
    const raw = data?.points ?? [];
    if (period !== 'week') return raw;
    const weekdays = t('stats.weekdays', { returnObjects: true });
    if (!Array.isArray(weekdays) || weekdays.length !== 7) return raw;
    return raw.map((point, index) => ({
      ...point,
      label: typeof weekdays[index] === 'string' ? weekdays[index] : point.label,
    }));
  }, [data?.points, period, t]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={palette.primary}
          />
        }>
        <Text style={[styles.screenTitle, { color: palette.text }]}>{t('stats.title')}</Text>

        {/* Period Tabs */}
        <View
          style={[
            styles.periodBar,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          {PERIODS.map((p) => {
            const active = p === period;
            return (
              <Pressable
                key={p}
                onPress={() => {
                  setPeriod(p);
                  setCursorDate(new Date());
                }}
                style={[
                  styles.periodBtn,
                  active && { backgroundColor: palette.primary },
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.periodBtnText,
                    { color: active ? palette.primaryText : palette.textSecondary },
                  ]}>
                  {t(`stats.periods.${p}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Date Stepper */}
        {period !== 'total' && (
          <View
            style={[
              styles.stepper,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Pressable
              onPress={() => setCursorDate((prev) => shiftDate(period, prev, -1))}
              style={styles.stepBtn}>
              <Ionicons name="chevron-back" size={20} color={palette.text} />
            </Pressable>
            <Text style={[styles.dateLabel, { color: palette.text }]}>{dateLabel}</Text>
            <Pressable
              disabled={!canGoForward}
              onPress={() => setCursorDate((prev) => shiftDate(period, prev, 1))}
              style={[styles.stepBtn, !canGoForward && { opacity: 0.3 }]}>
              <Ionicons name="chevron-forward" size={20} color={palette.text} />
            </Pressable>
          </View>
        )}

        {/* Chart Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            {period === 'day' ? t('stats.chartTitleDay') : t('stats.chartTitlePeriod')}
          </Text>
          {isLoading && !data ? (
            <View style={styles.chartLoader}>
              <ActivityIndicator color={palette.primary} />
            </View>
          ) : (
            <EnergyChart
              key={`${period}-${dateKey}`}
              points={chartPoints}
              mode={period === 'day' ? 'line' : 'bar'}
              unitLabel={period === 'day' ? t('common.kw') : t('common.kwh')}
            />
          )}
        </View>

        {/* Self-consumption & Self-sufficiency */}
        {data && (
          <>
            <View style={styles.donutRow}>
              <DonutGauge
                percent={data.selfConsumptionPercent}
                color={palette.solar}
                label={t('stats.selfConsumption')}
                description={t('stats.selfConsumptionDesc')}
              />
              <DonutGauge
                percent={data.selfSufficiencyPercent}
                color={palette.gridExport}
                label={t('stats.selfSufficiency')}
                description={t('stats.selfSufficiencyDesc')}
              />
            </View>

            {/* Period Totals */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <View style={styles.summaryGrid}>
                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    {t('stats.summaryYield')}
                  </Text>
                  <Text style={[styles.summaryValue, { color: palette.solar }]}>
                    {formatEnergy(data.totalYieldKwh, resolvedLanguage)}
                  </Text>
                </View>

                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    {t('stats.summaryLoad')}
                  </Text>
                  <Text
                    style={[
                      styles.summaryValue,
                      { color: data.hasConsumptionData ? palette.home : palette.textMuted },
                    ]}>
                    {data.hasConsumptionData
                      ? formatEnergy(data.totalLoadKwh, resolvedLanguage)
                      : '—'}
                  </Text>
                </View>

                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    {t('stats.summaryExport')}
                  </Text>
                  <Text
                    style={[
                      styles.summaryValue,
                      { color: data.hasConsumptionData ? palette.gridExport : palette.textMuted },
                    ]}>
                    {data.hasConsumptionData
                      ? formatEnergy(data.totalGridExportKwh, resolvedLanguage)
                      : '—'}
                  </Text>
                </View>

                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    {t('stats.summaryImport')}
                  </Text>
                  <Text
                    style={[
                      styles.summaryValue,
                      { color: data.hasConsumptionData ? palette.gridImport : palette.textMuted },
                    ]}>
                    {data.hasConsumptionData
                      ? formatEnergy(data.totalGridImportKwh, resolvedLanguage)
                      : '—'}
                  </Text>
                </View>
              </View>

              {netRevenue !== undefined && income && (
                <View style={[styles.peakFooter, { borderTopColor: palette.border }]}>
                  <View style={styles.revenueLabelCol}>
                    <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                      {t('stats.netRevenue')}
                    </Text>
                    <Text style={[styles.revenueHint, { color: palette.textMuted }]}>
                      {t('stats.netRevenueHint', {
                        price: formatMoney(income.pricePerKwh ?? 0, income.currency, resolvedLanguage),
                      })}
                    </Text>
                  </View>
                  <Text style={[styles.summaryValue, { color: palette.success }]}>
                    {formatMoney(netRevenue, income.currency, resolvedLanguage)}
                  </Text>
                </View>
              )}

              {period === 'day' && data.peakPowerW > 0 && (
                <View style={[styles.peakFooter, { borderTopColor: palette.border }]}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    {t('stats.peakPower')}
                  </Text>
                  <Text style={[styles.peakVal, { color: palette.text }]}>
                    {formatPower(data.peakPowerW, resolvedLanguage, powerUnit)}
                    {data.peakTimeLabel ? ` · ${data.peakTimeLabel}` : ''}
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  periodBar: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 2,
    borderRadius: 10,
    alignItems: 'center',
  },
  periodBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  stepBtn: {
    padding: 8,
  },
  dateLabel: {
    fontSize: 15,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  chartLoader: {
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  summaryCell: {
    width: '50%',
    gap: 4,
  },
  summaryLabel: {
    fontSize: 12,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  peakFooter: {
    borderTopWidth: 1,
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  revenueLabelCol: {
    flexShrink: 1,
    gap: 2,
  },
  revenueHint: {
    fontSize: 11,
  },
  peakVal: {
    fontSize: 14,
    fontWeight: '700',
  },
});
