import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  openURL,
  padding,
  paddingAll,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { EMPTY_WIDGET_PROPS, type SolarWidgetProps } from './types';

const SolarSmallAndroidLayout = (props: SolarWidgetProps, environment: WidgetEnvironment) => {
  'widget';

  const isDark =
    props.theme === 'dark' || (props.theme === 'system' && environment.colorScheme === 'dark');

  const bg = isDark ? '#0B1120' : '#FFFFFF';
  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#475569';
  const solarColor = isDark ? '#FBBF24' : '#D97706';

  return (
    <Box
      contentAlignment="topStart"
      modifiers={[
        fillMaxSize(),
        background(bg),
        cornerRadius(20),
        paddingAll(14),
        openURL('solarapp://'),
      ]}>
      <Box contentAlignment="topStart" modifiers={[fillMaxSize()]}>
        <Text color={textSecondary} maxLines={1} style={{ fontSize: 12, fontWeight: '600' }}>
          {`☀ ${props.plantName}`}
        </Text>
      </Box>

      <Box contentAlignment="centerStart" modifiers={[fillMaxSize()]}>
        <Column>
          <Text color={textSecondary} style={{ fontSize: 11, fontWeight: '500' }}>
            {props.labelSolar}
          </Text>
          <Spacer modifiers={[height(2)]} />
          <Text color={solarColor} maxLines={1} style={{ fontSize: 24, fontWeight: 'bold' }}>
            {props.pvPower}
          </Text>
        </Column>
      </Box>

      <Box contentAlignment="bottomStart" modifiers={[fillMaxSize()]}>
        <Column>
          <Text color={textSecondary} style={{ fontSize: 10, fontWeight: '500' }}>
            {props.labelToday}
          </Text>
          <Text color={textPrimary} maxLines={1} style={{ fontSize: 13, fontWeight: 'bold' }}>
            {props.yieldToday}
          </Text>
        </Column>
      </Box>

      <Box contentAlignment="bottomEnd" modifiers={[fillMaxSize()]}>
        <Text color={textSecondary} style={{ fontSize: 10, fontWeight: '500' }}>
          {props.updatedLabel}
        </Text>
      </Box>
    </Box>
  );
};

const SolarMediumAndroidLayout = (props: SolarWidgetProps, environment: WidgetEnvironment) => {
  'widget';

  const isDark =
    props.theme === 'dark' || (props.theme === 'system' && environment.colorScheme === 'dark');

  const bg = isDark ? '#0B1120' : '#FFFFFF';
  const cardBg = isDark ? '#162038' : '#F1F5F9';
  const solarBg = props.pvActive ? (isDark ? '#2B2210' : '#FEF3C7') : cardBg;
  const homeBg = props.loadActive ? (isDark ? '#142440' : '#DBEAFE') : cardBg;
  const gridBg =
    props.gridDirection === 'export'
      ? isDark
        ? '#0E2D24'
        : '#D1FAE5'
      : props.gridDirection === 'import'
        ? isDark
          ? '#32181D'
          : '#FEE2E2'
        : cardBg;
  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#475569';
  const mutedFlow = isDark ? '#475569' : '#CBD5E1';
  const solarColor = props.pvActive ? (isDark ? '#FBBF24' : '#D97706') : textSecondary;
  const homeColor = props.loadActive ? (isDark ? '#60A5FA' : '#2563EB') : textSecondary;
  const exportColor = isDark ? '#34D399' : '#059669';
  const importColor = isDark ? '#F87171' : '#DC2626';
  const gridColor =
    props.gridDirection === 'export'
      ? exportColor
      : props.gridDirection === 'import'
        ? importColor
        : textSecondary;

  const solarFlowArrow = props.pvActive ? '──▶' : '···';
  const solarFlowColor = props.pvActive ? solarColor : mutedFlow;
  const gridFlowArrow =
    props.gridDirection === 'export'
      ? '──▶'
      : props.gridDirection === 'import'
        ? '◀──'
        : '···';
  const gridFlowColor = props.gridDirection === 'idle' ? mutedFlow : gridColor;

  return (
    <Box
      contentAlignment="topStart"
      modifiers={[
        fillMaxSize(),
        background(bg),
        cornerRadius(20),
        paddingAll(14),
        openURL('solarapp://'),
      ]}>
      {/* Header: plant name on left, today's revenue + updated time on right */}
      <Box contentAlignment="topStart" modifiers={[fillMaxSize()]}>
        <Text color={textPrimary} maxLines={1} style={{ fontSize: 13, fontWeight: '600' }}>
          {`☀ ${props.plantName}`}
        </Text>
      </Box>
      <Box contentAlignment="topEnd" modifiers={[fillMaxSize()]}>
        <Row verticalAlignment="center">
          {props.incomeToday ? (
            <Text color={exportColor} maxLines={1} style={{ fontSize: 12, fontWeight: 'bold' }}>
              {props.incomeToday}
            </Text>
          ) : null}
          {props.incomeToday ? <Spacer modifiers={[width(8)]} /> : null}
          <Text color={textSecondary} style={{ fontSize: 11, fontWeight: '500' }}>
            {props.updatedLabel}
          </Text>
        </Row>
      </Box>

      {/* Middle: Energy flow diagram (Solar -> Home <-> Grid) */}
      <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
        <Row
          horizontalAlignment="center"
          verticalAlignment="center"
          modifiers={[fillMaxWidth()]}>
          {/* Solar node */}
          <Column
            horizontalAlignment="center"
            modifiers={[background(solarBg), cornerRadius(14), padding(10, 7, 10, 7)]}>
            <Text color={solarColor} style={{ fontSize: 16 }}>
              ☀
            </Text>
            <Text color={solarColor} maxLines={1} style={{ fontSize: 14, fontWeight: 'bold' }}>
              {props.pvPower}
            </Text>
            <Text color={textSecondary} maxLines={1} style={{ fontSize: 10, fontWeight: '500' }}>
              {props.labelSolar}
            </Text>
          </Column>

          {/* Solar -> Home flow arrow */}
          <Spacer modifiers={[width(4)]} />
          <Text color={solarFlowColor} style={{ fontSize: 11, fontWeight: 'bold' }}>
            {solarFlowArrow}
          </Text>
          <Spacer modifiers={[width(4)]} />

          {/* Home node */}
          <Column
            horizontalAlignment="center"
            modifiers={[background(homeBg), cornerRadius(14), padding(10, 7, 10, 7)]}>
            <Text color={homeColor} style={{ fontSize: 16 }}>
              🏠
            </Text>
            <Text color={homeColor} maxLines={1} style={{ fontSize: 14, fontWeight: 'bold' }}>
              {props.loadPower}
            </Text>
            <Text color={textSecondary} maxLines={1} style={{ fontSize: 10, fontWeight: '500' }}>
              {props.labelHome}
            </Text>
          </Column>

          {/* Home <-> Grid flow arrow */}
          <Spacer modifiers={[width(4)]} />
          <Text color={gridFlowColor} style={{ fontSize: 11, fontWeight: 'bold' }}>
            {gridFlowArrow}
          </Text>
          <Spacer modifiers={[width(4)]} />

          {/* Grid node */}
          <Column
            horizontalAlignment="center"
            modifiers={[background(gridBg), cornerRadius(14), padding(10, 7, 10, 7)]}>
            <Text color={gridColor} style={{ fontSize: 16 }}>
              ⚡
            </Text>
            <Text color={gridColor} maxLines={1} style={{ fontSize: 14, fontWeight: 'bold' }}>
              {props.gridPower}
            </Text>
            <Text color={textSecondary} maxLines={1} style={{ fontSize: 10, fontWeight: '500' }}>
              {props.labelGrid}
            </Text>
          </Column>
        </Row>
      </Box>

      {/* Footer: daily yield on left, export/import on right */}
      <Box contentAlignment="bottomStart" modifiers={[fillMaxSize()]}>
        <Text color={textPrimary} maxLines={1} style={{ fontSize: 12, fontWeight: 'bold' }}>
          {`${props.labelToday}: ${props.yieldToday}`}
        </Text>
      </Box>
      <Box contentAlignment="bottomEnd" modifiers={[fillMaxSize()]}>
        <Row verticalAlignment="center">
          <Text color={exportColor} maxLines={1} style={{ fontSize: 11, fontWeight: '600' }}>
            {`↑ ${props.exportToday}`}
          </Text>
          <Spacer modifiers={[width(8)]} />
          <Text color={importColor} maxLines={1} style={{ fontSize: 11, fontWeight: '600' }}>
            {`↓ ${props.importToday}`}
          </Text>
        </Row>
      </Box>
    </Box>
  );
};

export const solarSmallWidget = createWidget<SolarWidgetProps>(
  'SolarSmallWidget',
  SolarSmallAndroidLayout,
  EMPTY_WIDGET_PROPS
);

export const solarMediumWidget = createWidget<SolarWidgetProps>(
  'SolarMediumWidget',
  SolarMediumAndroidLayout,
  EMPTY_WIDGET_PROPS
);

export function updateNativeWidgets(props: SolarWidgetProps): void {
  try {
    solarSmallWidget.updateSnapshot(props);
    solarMediumWidget.updateSnapshot(props);
  } catch (err) {
    if (__DEV__) {
      console.warn('[SolarWidget] updateSnapshot failed:', err);
    }
  }
}

export function reloadNativeWidgets(): void {
  try {
    solarSmallWidget.reload();
    solarMediumWidget.reload();
  } catch (err) {
    if (__DEV__) {
      console.warn('[SolarWidget] reload failed:', err);
    }
  }
}
