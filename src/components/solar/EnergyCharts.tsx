import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { usePreferences } from '@/context/PreferencesContext';
import { formatNumber } from '@/i18n';
import type { ChartDataPoint } from '@/types/solar';

interface ChartProps {
  points: ChartDataPoint[];
  mode: 'line' | 'bar';
  unitLabel: string;
}

export function EnergyChart({ points, mode, unitLabel }: ChartProps) {
  const { t } = useTranslation();
  const { palette, resolvedLanguage } = usePreferences();
  const { width: windowWidth } = useWindowDimensions();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);

  const handleChartLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== measuredWidth) {
      setMeasuredWidth(nextWidth);
    }
  };

  if (points.length === 0) {
    return (
      <View
        style={[
          styles.emptyChart,
          { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
        ]}>
        <Text style={{ color: palette.textSecondary }}>{t('common.noData')}</Text>
      </View>
    );
  }

  const width = measuredWidth ?? Math.max(280, Math.round(windowWidth - 64));
  const height = 190;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 28;
  const plotW = Math.max(1, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    1,
    ...points.map((p) => Math.max(p.pv, p.load, p.gridImport, p.gridExport))
  );
  const yTicks = [0, 0.5, 1];

  const getX = (i: number) => {
    if (points.length === 1) return padLeft + plotW / 2;
    if (mode === 'bar') {
      const slot = plotW / points.length;
      return padLeft + slot * i + slot / 2;
    }
    return padLeft + (plotW / (points.length - 1)) * i;
  };

  const getY = (val: number) => padTop + plotH - (Math.max(0, val) / maxVal) * plotH;

  const buildPath = (key: 'pv' | 'load') =>
    points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p[key]).toFixed(1)}`)
      .join(' ');

  const pvLinePath = buildPath('pv');
  const pvAreaPath = `${pvLinePath} L ${getX(points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
  const hasLoad = points.some((p) => p.load > 0);
  const loadLinePath = hasLoad ? buildPath('load') : '';

  const selected = selectedIndex !== null ? points[selectedIndex] : null;
  const maxLabels = Math.max(6, Math.floor(plotW / 52));
  const labelStride =
    points.length <= maxLabels ? 1 : Math.max(1, Math.ceil(points.length / maxLabels));

  return (
    <View style={styles.wrapper}>
      {/* Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: palette.solar }]} />
          <Text style={[styles.legendText, { color: palette.textSecondary }]}>
            {t('stats.legendPv')}
          </Text>
        </View>
        {hasLoad && (
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: palette.home }]} />
            <Text style={[styles.legendText, { color: palette.textSecondary }]}>
              {t('stats.legendLoad')}
            </Text>
          </View>
        )}
      </View>

      {/* Selected point banner */}
      <View
        style={[
          styles.tooltipBar,
          { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
        ]}>
        {selected ? (
          <View style={styles.tooltipValues}>
            <Text style={[styles.tooltipLabel, { color: palette.text }]}>{selected.label}</Text>
            <Text style={[styles.tooltipMetric, { color: palette.solar }]}>
              PV: {formatNumber(selected.pv, resolvedLanguage, 1)} {unitLabel}
            </Text>
            {hasLoad && (
              <Text style={[styles.tooltipMetric, { color: palette.home }]}>
                {t('stats.legendLoad')}: {formatNumber(selected.load, resolvedLanguage, 1)}{' '}
                {unitLabel}
              </Text>
            )}
          </View>
        ) : (
          <Text style={[styles.tooltipHint, { color: palette.textMuted }]}>
            {t('stats.tapBarHint')}
          </Text>
        )}
      </View>

      <View style={styles.chartBox} onLayout={handleChartLayout}>
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="pvGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={palette.solar} stopOpacity={0.35} />
            <Stop offset="100%" stopColor={palette.solar} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>

        {/* Horizontal gridlines + Y labels */}
        {yTicks.map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const val = maxVal * ratio;
          return (
            <React.Fragment key={ratio}>
              <Line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={palette.border}
                strokeWidth={1}
                strokeDasharray="3,3"
              />
              <SvgText
                x={padLeft - 6}
                y={y + 4}
                fontSize={10}
                fill={palette.textMuted}
                textAnchor="end">
                {formatNumber(val, resolvedLanguage, val < 10 ? 1 : 0)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {mode === 'line' ? (
          <>
            <Path d={pvAreaPath} fill="url(#pvGrad)" />
            <Path
              d={pvLinePath}
              fill="none"
              stroke={palette.solar}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            {hasLoad && (
              <Path
                d={loadLinePath}
                fill="none"
                stroke={palette.home}
                strokeWidth={2}
                strokeDasharray="4,3"
                strokeLinejoin="round"
              />
            )}
            {points.map((p, i) => {
              const cx = getX(i);
              const cy = getY(p.pv);
              const isSelected = selectedIndex === i;
              return (
                <Circle
                  key={`${p.label}-${i}`}
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 5.5 : 3}
                  fill={isSelected ? palette.solar : palette.surface}
                  stroke={palette.solar}
                  strokeWidth={2}
                />
              );
            })}
          </>
        ) : (
          points.map((p, i) => {
            const slot = plotW / points.length;
            const barWidth = hasLoad
              ? Math.max(4, Math.min(24, slot * 0.36))
              : Math.max(6, Math.min(36, slot * 0.6));
            const centerX = getX(i);
            const pvH = (Math.max(0, p.pv) / maxVal) * plotH;
            const loadH = (Math.max(0, p.load) / maxVal) * plotH;
            const isSelected = selectedIndex === i;
            return (
              <React.Fragment key={`${p.label}-${i}`}>
                <Rect
                  x={hasLoad ? centerX - barWidth - 1 : centerX - barWidth / 2}
                  y={padTop + plotH - pvH}
                  width={barWidth}
                  height={Math.max(2, pvH)}
                  rx={3}
                  fill={palette.solar}
                  opacity={selectedIndex === null || isSelected ? 1 : 0.45}
                />
                {hasLoad && (
                  <Rect
                    x={centerX + 1}
                    y={padTop + plotH - loadH}
                    width={barWidth}
                    height={Math.max(2, loadH)}
                    rx={3}
                    fill={palette.home}
                    opacity={selectedIndex === null || isSelected ? 1 : 0.45}
                  />
                )}
              </React.Fragment>
            );
          })
        )}

        {/* X axis labels */}
        {points.map((p, i) => {
          const isLast = i === points.length - 1;
          const isStrided = i % labelStride === 0;
          if (!isStrided && !isLast) return null;
          if (isStrided && !isLast && points.length - 1 - i <= Math.floor(labelStride * 0.75)) {
            return null;
          }
          return (
            <SvgText
              key={`lbl-${p.label}-${i}`}
              x={getX(i)}
              y={height - 6}
              fontSize={10}
              fill={selectedIndex === i ? palette.text : palette.textMuted}
              fontWeight={selectedIndex === i ? '700' : '400'}
              textAnchor="middle">
              {p.label}
            </SvgText>
          );
        })}
        </Svg>

        {/* Transparent interactive touch strips for easy point selection */}
        <View
          style={[
            styles.touchOverlay,
            { left: padLeft, right: padRight, top: padTop, bottom: padBottom },
          ]}
          pointerEvents="box-none">
          {points.map((p, i) => (
            <Pressable
              key={`hit-${p.label}-${i}`}
              style={styles.touchColumn}
              onPress={() => setSelectedIndex(selectedIndex === i ? null : i)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

interface DonutProps {
  percent?: number;
  color: string;
  label: string;
  description: string;
}

export function DonutGauge({ percent, color, label, description }: DonutProps) {
  const { palette, resolvedLanguage } = usePreferences();
  const hasValue = percent !== undefined && Number.isFinite(percent);
  const clamped = hasValue ? Math.max(0, Math.min(100, percent)) : 0;
  const size = 86;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  return (
    <View
      style={[
        styles.donutCard,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}>
      <View style={styles.donutSvgBox}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={palette.surfaceElevated}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {hasValue && (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={offset}
              strokeLinecap="round"
              fill="none"
              rotation="-90"
              origin={`${size / 2}, ${size / 2}`}
            />
          )}
        </Svg>
        <View style={styles.donutCenter}>
          <Text
            style={[
              styles.donutValue,
              { color: hasValue ? palette.text : palette.textMuted },
            ]}>
            {hasValue ? `${formatNumber(clamped, resolvedLanguage, 0)}%` : '—'}
          </Text>
        </View>
      </View>
      <Text style={[styles.donutTitle, { color: palette.text }]} numberOfLines={2}>
        {label}
      </Text>
      <Text style={[styles.donutDesc, { color: palette.textSecondary }]} numberOfLines={2}>
        {description}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    gap: 8,
  },
  emptyChart: {
    height: 160,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '500',
  },
  tooltipBar: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  tooltipValues: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  tooltipLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  tooltipMetric: {
    fontSize: 12,
    fontWeight: '600',
  },
  tooltipHint: {
    fontSize: 12,
  },
  chartBox: {
    position: 'relative',
    width: '100%',
  },
  touchOverlay: {
    position: 'absolute',
    flexDirection: 'row',
  },
  touchColumn: {
    flex: 1,
    height: '100%',
  },
  donutCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  donutSvgBox: {
    width: 86,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  donutTitle: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  donutDesc: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 15,
  },
});
