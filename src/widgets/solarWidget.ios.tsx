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

        <HStack alignment="center" spacing={5}>
          <VStack
            alignment="center"
            spacing={3}
            modifiers={[
              padding({ horizontal: 8, vertical: 8 }),
              frame({ maxWidth: 9999, alignment: 'center' }),
              background(solarBg),
              cornerRadius(14),
            ]}>
            <Image systemName="sun.max.fill" size={18} color={solarColor} />
            <Text
              modifiers={[
                font({ size: 15, weight: 'bold' }),
                foregroundStyle(solarColor),
                monospacedDigit(),
                lineLimit(1),
              ]}>
              {props.pvPower}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'medium' }),
                foregroundStyle(textSecondary),
                lineLimit(1),
              ]}>
              {props.labelSolar}
            </Text>
          </VStack>

          <Image
            systemName={props.pvActive ? 'arrow.right' : 'minus'}
            size={12}
            color={props.pvActive ? solarColor : mutedFlow}
          />

          <VStack
            alignment="center"
            spacing={3}
            modifiers={[
              padding({ horizontal: 8, vertical: 8 }),
              frame({ maxWidth: 9999, alignment: 'center' }),
              background(homeBg),
              cornerRadius(14),
            ]}>
            <Image systemName="house.fill" size={18} color={homeColor} />
            <Text
              modifiers={[
                font({ size: 15, weight: 'bold' }),
                foregroundStyle(homeColor),
                monospacedDigit(),
                lineLimit(1),
              ]}>
              {props.loadPower}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'medium' }),
                foregroundStyle(textSecondary),
                lineLimit(1),
              ]}>
              {props.labelHome}
            </Text>
          </VStack>

          <Image
            systemName={
              props.gridDirection === 'export'
                ? 'arrow.right'
                : props.gridDirection === 'import'
                  ? 'arrow.left'
                  : 'minus'
            }
            size={12}
            color={props.gridDirection === 'idle' ? mutedFlow : gridColor}
          />

          <VStack
            alignment="center"
            spacing={3}
            modifiers={[
              padding({ horizontal: 8, vertical: 8 }),
              frame({ maxWidth: 9999, alignment: 'center' }),
              background(gridBg),
              cornerRadius(14),
            ]}>
            <Image systemName="bolt.fill" size={18} color={gridColor} />
            <Text
              modifiers={[
                font({ size: 15, weight: 'bold' }),
                foregroundStyle(gridColor),
                monospacedDigit(),
                lineLimit(1),
              ]}>
              {props.gridPower}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'medium' }),
                foregroundStyle(textSecondary),
                lineLimit(1),
              ]}>
              {props.labelGrid}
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
