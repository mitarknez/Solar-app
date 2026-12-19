import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';

import { HouseIcon, PowerPylonIcon, SolarPanelIcon } from '@/components/solar/EnergyFlowIcons';
import { usePreferences } from '@/context/PreferencesContext';
import { formatPower } from '@/i18n';
import type { PlantRealtimeData } from '@/types/solar';

interface Props {
  data: PlantRealtimeData;
}

export function EnergyFlowDiagram({ data }: Props) {
  const { t } = useTranslation();
  const { palette, resolvedLanguage, powerUnit } = usePreferences();

  const hasBattery = Boolean(data.battery);
  const pvActive = data.pvPowerW > 10;
  const loadActive = data.loadPowerW > 10;
  const isImporting = data.gridPowerW > 15;
  const isExporting = data.gridPowerW < -15;
  const gridColor = isImporting
    ? palette.gridImport
    : isExporting
      ? palette.gridExport
      : palette.textMuted;

  const gridSubtitle = isImporting
    ? t('dashboard.gridImporting')
    : isExporting
      ? t('dashboard.gridExporting')
      : t('dashboard.gridBalanced');

  const batState = data.battery?.state ?? 'idle';
  const batActive = batState !== 'idle';

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          {t('dashboard.energyFlow')}
        </Text>
      </View>

      <View style={styles.diagramContainer}>
        {/* Top node: Solar PV */}
        <View style={styles.topRow}>
          <View
            style={[
              styles.node,
              {
                backgroundColor: pvActive ? palette.solarSoft : palette.surfaceElevated,
                borderColor: pvActive ? palette.solar : palette.border,
              },
            ]}>
            <SolarPanelIcon
              size={32}
              color={pvActive ? palette.solar : palette.textMuted}
            />
            <Text style={[styles.nodeValue, { color: palette.text }]}>
              {formatPower(data.pvPowerW, resolvedLanguage, powerUnit)}
            </Text>
            <Text style={[styles.nodeLabel, { color: palette.textSecondary }]}>
              {t('dashboard.solarPanels')}
            </Text>
          </View>
        </View>

        {/* SVG Flow connectors */}
        <View style={styles.svgWrapper}>
          <Svg width="100%" height={hasBattery ? 92 : 76} viewBox="0 0 300 84">
            {/* Hub center circle */}
            <Circle
              cx="150"
              cy="42"
              r="7"
              fill={palette.primary}
              opacity={0.9}
            />

            {/* Solar -> Hub */}
            <Line
              x1="150"
              y1="2"
              x2="150"
              y2="34"
              stroke={pvActive ? palette.solar : palette.border}
              strokeWidth={pvActive ? 3 : 2}
              strokeDasharray={pvActive ? '6,4' : undefined}
            />
            {pvActive && (
              <Polygon points="145,25 155,25 150,33" fill={palette.solar} />
            )}

            {/* Hub -> Home (bottom-left) */}
            <Line
              x1="143"
              y1="45"
              x2="65"
              y2="80"
              stroke={loadActive ? palette.home : palette.border}
              strokeWidth={loadActive ? 3 : 2}
              strokeDasharray={loadActive ? '6,4' : undefined}
            />
            {loadActive && (
              <Polygon points="68,71 76,78 65,80" fill={palette.home} />
            )}

            {/* Hub <-> Grid (bottom-right) */}
            <Line
              x1="157"
              y1="45"
              x2="235"
              y2="80"
              stroke={gridColor}
              strokeWidth={isImporting || isExporting ? 3 : 2}
              strokeDasharray={isImporting || isExporting ? '6,4' : undefined}
            />
            {isExporting && (
              <Polygon points="232,71 224,78 235,80" fill={palette.gridExport} />
            )}
            {isImporting && (
              <Polygon points="164,53 172,46 160,46" fill={palette.gridImport} />
            )}

            {/* Optional Hub <-> Battery (straight down) */}
            {hasBattery && (
              <>
                <Line
                  x1="150"
                  y1="50"
                  x2="150"
                  y2="82"
                  stroke={batActive ? palette.battery : palette.border}
                  strokeWidth={batActive ? 3 : 2}
                  strokeDasharray={batActive ? '6,4' : undefined}
                />
                {batState === 'charging' && (
                  <Polygon points="145,72 155,72 150,80" fill={palette.battery} />
                )}
                {batState === 'discharging' && (
                  <Polygon points="145,60 155,60 150,52" fill={palette.battery} />
                )}
              </>
            )}
          </Svg>
        </View>

        {/* Bottom nodes: Home Load, (Optional Battery), Grid */}
        <View style={styles.bottomRow}>
          <View
            style={[
              styles.node,
              styles.bottomNode,
              {
                backgroundColor: loadActive ? palette.homeSoft : palette.surfaceElevated,
                borderColor: loadActive ? palette.home : palette.border,
              },
            ]}>
            <HouseIcon
              size={30}
              color={loadActive ? palette.home : palette.textMuted}
            />
            <Text style={[styles.nodeValue, { color: palette.text }]}>
              {formatPower(data.loadPowerW, resolvedLanguage, powerUnit)}
            </Text>
            <Text style={[styles.nodeLabel, { color: palette.textSecondary }]} numberOfLines={1}>
              {t('dashboard.homeLoad')}
            </Text>
          </View>

          {hasBattery && data.battery && (
            <View
              style={[
                styles.node,
                styles.bottomNode,
                {
                  backgroundColor: palette.batterySoft,
                  borderColor: palette.battery,
                },
              ]}>
              <Ionicons name="battery-charging" size={20} color={palette.battery} />
              <Text style={[styles.nodeValue, { color: palette.text }]}>
                {Math.round(data.battery.socPercent)}%
              </Text>
              <Text style={[styles.nodeLabel, { color: palette.textSecondary }]} numberOfLines={1}>
                {formatPower(Math.abs(data.battery.powerW), resolvedLanguage, powerUnit)}
              </Text>
            </View>
          )}

          <View
            style={[
              styles.node,
              styles.bottomNode,
              {
                backgroundColor: isImporting
                  ? palette.gridImportSoft
                  : isExporting
                    ? palette.gridExportSoft
                    : palette.surfaceElevated,
                borderColor: isImporting || isExporting ? gridColor : palette.border,
              },
            ]}>
            <PowerPylonIcon size={30} color={gridColor} />
            <Text style={[styles.nodeValue, { color: palette.text }]}>
              {formatPower(Math.abs(data.gridPowerW), resolvedLanguage, powerUnit)}
            </Text>
            <Text style={[styles.nodeLabel, { color: gridColor }]} numberOfLines={1}>
              {gridSubtitle}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  diagramContainer: {
    alignItems: 'center',
  },
  topRow: {
    alignItems: 'center',
    width: '100%',
  },
  svgWrapper: {
    width: '100%',
    alignItems: 'center',
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
  },
  node: {
    minWidth: 126,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 4,
  },
  bottomNode: {
    flex: 1,
    minWidth: 0,
  },
  nodeValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  nodeLabel: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
});
