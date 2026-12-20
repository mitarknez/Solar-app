import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  cornerRadius,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  monospacedDigit,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { EMPTY_WIDGET_PROPS, type SolarWidgetProps } from './types';

const SolarWidgetLayout = (props: SolarWidgetProps, environment: WidgetEnvironment) => {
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
  const statusColor =
    props.status === 'alarm'
      ? importColor
      : props.status === 'offline'
        ? textSecondary
        : exportColor;

  if (environment.widgetFamily === 'systemMedium') {
    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[
          padding({ all: 14 }),
          frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'topLeading' }),
          containerBackground(bg, 'widget'),
          widgetURL('solarapp://'),
        ]}>
        <HStack alignment="center" spacing={6}>
          <Image systemName="sun.max.fill" size={14} color={solarColor} />
          <Text
            modifiers={[
              font({ size: 13, weight: 'semibold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
            ]}>
            {props.plantName}
          </Text>
          <Spacer />
          {props.incomeToday ? (
            <Text
              modifiers={[
                font({ size: 12, weight: 'bold' }),
                foregroundStyle(exportColor),
                monospacedDigit(),
                lineLimit(1),
              ]}>
              {props.incomeToday}
            </Text>
          ) : null}
          <Image systemName="circle.fill" size={7} color={statusColor} />
          <Text
            modifiers={[
              font({ size: 11, weight: 'medium' }),
              foregroundStyle(textSecondary),
              monospacedDigit(),
            ]}>
            {props.updatedLabel}
          </Text>
        </HStack>

        <HStack alignment="center" spacing={8}>
          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              padding({ horizontal: 10, vertical: 8 }),
              frame({ maxWidth: 9999, alignment: 'leading' }),
              background(cardBg),
              cornerRadius(12),
            ]}>
            <HStack alignment="center" spacing={4}>
              <Image systemName="sun.max.fill" size={11} color={solarColor} />
              <Text
                modifiers={[
                  font({ size: 11, weight: 'medium' }),
                  foregroundStyle(textSecondary),
                  lineLimit(1),
                ]}>
                {props.labelSolar}
              </Text>
            </HStack>
            <Text
              modifiers={[
                font({ size: 16, weight: 'bold' }),
                foregroundStyle(solarColor),
                monospacedDigit(),
                lineLimit(1),
              ]}>
              {props.pvPower}
            </Text>
          </VStack>

          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              padding({ horizontal: 10, vertical: 8 }),
              frame({ maxWidth: 9999, alignment: 'leading' }),
              background(cardBg),
              cornerRadius(12),
            ]}>
            <HStack alignment="center" spacing={4}>
              <Image systemName="house.fill" size={11} color={homeColor} />
              <Text
                modifiers={[
                  font({ size: 11, weight: 'medium' }),
                  foregroundStyle(textSecondary),
                  lineLimit(1),
                ]}>
                {props.labelHome}
              </Text>
            </HStack>
            <Text
              modifiers={[
                font({ size: 16, weight: 'bold' }),
                foregroundStyle(homeColor),
                monospacedDigit(),
                lineLimit(1),
              ]}>
              {props.loadPower}
            </Text>
          </VStack>

          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              padding({ horizontal: 10, vertical: 8 }),
              frame({ maxWidth: 9999, alignment: 'leading' }),
              background(cardBg),
              cornerRadius(12),
            ]}>
            <HStack alignment="center" spacing={4}>
              <Image systemName="bolt.fill" size={11} color={gridColor} />
              <Text
                modifiers={[
                  font({ size: 11, weight: 'medium' }),
                  foregroundStyle(textSecondary),
                  lineLimit(1),
                ]}>
                {props.labelGrid}
              </Text>
            </HStack>
            <Text
              modifiers={[
                font({ size: 16, weight: 'bold' }),
                foregroundStyle(gridColor),
                monospacedDigit(),
                lineLimit(1),
              ]}>
              {props.gridPower}
            </Text>
          </VStack>
        </HStack>

        <Spacer />

        <HStack alignment="center" spacing={8}>
          <HStack alignment="center" spacing={4}>
            <Text modifiers={[font({ size: 11, weight: 'medium' }), foregroundStyle(textSecondary)]}>
              {props.labelToday}
            </Text>
            <Text
              modifiers={[
                font({ size: 12, weight: 'bold' }),
                foregroundStyle(textPrimary),
                monospacedDigit(),
              ]}>
              {props.yieldToday}
            </Text>
          </HStack>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle(exportColor),
              monospacedDigit(),
            ]}>
            {`↑ ${props.exportToday}`}
          </Text>
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle(importColor),
              monospacedDigit(),
            ]}>
            {`↓ ${props.importToday}`}
          </Text>
        </HStack>
      </VStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[
        padding({ all: 14 }),
        frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'topLeading' }),
        containerBackground(bg, 'widget'),
        widgetURL('solarapp://'),
      ]}>
      <HStack alignment="center" spacing={5}>
        <Image systemName="sun.max.fill" size={14} color={solarColor} />
        <Text
          modifiers={[
            font({ size: 12, weight: 'semibold' }),
            foregroundStyle(textSecondary),
            lineLimit(1),
          ]}>
          {props.plantName}
        </Text>
        <Spacer />
        <Image systemName="circle.fill" size={7} color={statusColor} />
      </HStack>

      <Spacer />

      <VStack alignment="leading" spacing={2}>
        <Text
          modifiers={[
            font({ size: 11, weight: 'medium' }),
            foregroundStyle(textSecondary),
          ]}>
          {props.labelSolar}
        </Text>
        <Text
          modifiers={[
            font({ size: 26, weight: 'bold' }),
            foregroundStyle(solarColor),
            monospacedDigit(),
            lineLimit(1),
          ]}>
          {props.pvPower}
        </Text>
      </VStack>

      <Spacer />

      <HStack alignment="center" spacing={4}>
        <VStack alignment="leading" spacing={1}>
          <Text modifiers={[font({ size: 10, weight: 'medium' }), foregroundStyle(textSecondary)]}>
            {props.labelToday}
          </Text>
          <Text
            modifiers={[
              font({ size: 13, weight: 'bold' }),
              foregroundStyle(textPrimary),
              monospacedDigit(),
              lineLimit(1),
            ]}>
            {props.yieldToday}
          </Text>
        </VStack>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 10, weight: 'medium' }),
            foregroundStyle(textSecondary),
            monospacedDigit(),
          ]}>
          {props.updatedLabel}
        </Text>
      </HStack>
    </VStack>
  );
};

export const solarWidget = createWidget<SolarWidgetProps>(
  'SolarWidget',
  SolarWidgetLayout,
  EMPTY_WIDGET_PROPS
);

export function updateNativeWidgets(props: SolarWidgetProps): void {
  try {
    solarWidget.updateSnapshot(props);
  } catch {
    // Non-fatal in Expo Go or when native widget module is unavailable
  }
}

export function reloadNativeWidgets(): void {
  try {
    solarWidget.reload();
  } catch {
    // Non-fatal
  }
}
