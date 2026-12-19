import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { usePreferences } from '@/context/PreferencesContext';
import { formatDateTime } from '@/i18n';
import type { AlarmItem } from '@/types/solar';

interface Props {
  alarm: AlarmItem;
}

export function AlarmCard({ alarm }: Props) {
  const { t } = useTranslation();
  const { palette, resolvedLanguage } = usePreferences();

  const severityColor =
    alarm.severity === 'critical'
      ? palette.danger
      : alarm.severity === 'warning'
        ? palette.warning
        : palette.info;

  const severityBg =
    alarm.severity === 'critical'
      ? palette.dangerSoft
      : alarm.severity === 'warning'
        ? palette.warningSoft
        : palette.infoSoft;

  const iconName: keyof typeof Ionicons.glyphMap =
    alarm.severity === 'critical'
      ? 'alert-circle'
      : alarm.severity === 'warning'
        ? 'warning'
        : 'information-circle';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: alarm.active ? severityColor : palette.border,
        },
      ]}>
      <View style={styles.topRow}>
        <View style={styles.titleGroup}>
          <View style={[styles.iconBox, { backgroundColor: severityBg }]}>
            <Ionicons name={iconName} size={18} color={severityColor} />
          </View>
          <View style={styles.textWrap}>
            <Text style={[styles.title, { color: palette.text }]}>{alarm.title}</Text>
            <Text style={[styles.device, { color: palette.textSecondary }]}>
              {alarm.deviceName} · {t('alarms.code')}: {alarm.code}
            </Text>
          </View>
        </View>

        <View style={[styles.badge, { backgroundColor: severityBg }]}>
          <Text style={[styles.badgeText, { color: severityColor }]}>
            {t(`alarms.severity.${alarm.severity}`)}
          </Text>
        </View>
      </View>

      {alarm.description && (
        <Text style={[styles.desc, { color: palette.textSecondary }]}>{alarm.description}</Text>
      )}

      <View style={[styles.footer, { borderTopColor: palette.border }]}>
        <Text style={[styles.timeText, { color: palette.textMuted }]}>
          {t('alarms.startedAt')}: {formatDateTime(alarm.startedAt, resolvedLanguage)}
        </Text>
        {alarm.active ? (
          <Text style={[styles.activeTag, { color: severityColor }]}>
            ● {t('alarms.stillActive')}
          </Text>
        ) : (
          alarm.resolvedAt && (
            <Text style={[styles.timeText, { color: palette.textMuted }]}>
              {t('alarms.resolvedAt')}: {formatDateTime(alarm.resolvedAt, resolvedLanguage)}
            </Text>
          )
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  device: {
    fontSize: 12,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  desc: {
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 4,
  },
  timeText: {
    fontSize: 11,
  },
  activeTag: {
    fontSize: 11,
    fontWeight: '700',
  },
});
