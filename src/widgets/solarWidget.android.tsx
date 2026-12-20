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
  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#475569';
  const solarColor = isDark ? '#FBBF24' : '#D97706';
  const homeColor = isDark ? '#60A5FA' : '#2563EB';
  const exportColor = isDark ? '#34D399' : '#059669';
  const importColor = isDark ? '#F87171' : '#DC2626';
  const gridColor =
    props.gridDirection === 'export'
      ? exportColor
      : props.gridDirection === 'import'
        ? importColor
        : textSecondary;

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
      {/* Header: plant name on left, updated time on right */}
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

      {/* Middle: 3 energy flow cards centered vertically */}
      <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
        <Row
          horizontalAlignment="center"
          verticalAlignment="center"
          modifiers={[fillMaxWidth()]}>
          <Column
            modifiers={[background(cardBg), cornerRadius(12), padding(12, 9, 12, 9)]}>
            <Text color={textSecondary} maxLines={1} style={{ fontSize: 11, fontWeight: '500' }}>
              {props.labelSolar}
            </Text>
            <Spacer modifiers={[height(2)]} />
            <Text color={solarColor} maxLines={1} style={{ fontSize: 16, fontWeight: 'bold' }}>
              {props.pvPower}
            </Text>
          </Column>

          <Spacer modifiers={[width(8)]} />

          <Column
            modifiers={[background(cardBg), cornerRadius(12), padding(12, 9, 12, 9)]}>
            <Text color={textSecondary} maxLines={1} style={{ fontSize: 11, fontWeight: '500' }}>
              {props.labelHome}
            </Text>
            <Spacer modifiers={[height(2)]} />
            <Text color={homeColor} maxLines={1} style={{ fontSize: 16, fontWeight: 'bold' }}>
              {props.loadPower}
            </Text>
          </Column>

          <Spacer modifiers={[width(8)]} />

          <Column
            modifiers={[background(cardBg), cornerRadius(12), padding(12, 9, 12, 9)]}>
            <Text color={textSecondary} maxLines={1} style={{ fontSize: 11, fontWeight: '500' }}>
              {props.labelGrid}
            </Text>
            <Spacer modifiers={[height(2)]} />
            <Text color={gridColor} maxLines={1} style={{ fontSize: 16, fontWeight: 'bold' }}>
              {props.gridPower}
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
