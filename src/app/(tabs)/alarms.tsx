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

import { AlarmCard } from '@/components/solar/AlarmCard';
import { usePreferences } from '@/context/PreferencesContext';
import { usePlantAlarms } from '@/hooks/useSolarData';

type AlarmFilter = 'active' | 'history';

export default function AlarmsScreen() {
  const { t } = useTranslation();
  const { palette } = usePreferences();
  const { data: alarms, isLoading, isRefetching, refetch } = usePlantAlarms();

  const [filter, setFilter] = useState<AlarmFilter>('active');

  const activeAlarms = useMemo(
    () => (alarms ?? []).filter((a) => a.active),
    [alarms]
  );
  const historyAlarms = useMemo(
    () => (alarms ?? []).filter((a) => !a.active),
    [alarms]
  );

  const visibleList = filter === 'active' ? activeAlarms : historyAlarms;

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
        <Text style={[styles.screenTitle, { color: palette.text }]}>{t('alarms.title')}</Text>

        {/* Filter toggle */}
        <View
          style={[
            styles.segmentWrap,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Pressable
            onPress={() => setFilter('active')}
            style={[
              styles.segmentBtn,
              filter === 'active' && { backgroundColor: palette.primary },
            ]}>
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    filter === 'active' ? palette.primaryText : palette.textSecondary,
                },
              ]}>
              {t('alarms.activeTab')} ({activeAlarms.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setFilter('history')}
            style={[
              styles.segmentBtn,
              filter === 'history' && { backgroundColor: palette.primary },
            ]}>
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    filter === 'history' ? palette.primaryText : palette.textSecondary,
                },
              ]}>
              {t('alarms.historyTab')} ({historyAlarms.length})
            </Text>
          </Pressable>
        </View>

        {isLoading && !alarms ? (
          <View style={styles.emptyBox}>
            <ActivityIndicator color={palette.primary} />
          </View>
        ) : visibleList.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View
              style={[
                styles.emptyIconBox,
                {
                  backgroundColor:
                    filter === 'active' ? palette.successSoft : palette.surfaceElevated,
                },
              ]}>
              <Ionicons
                name={
                  filter === 'active'
                    ? 'checkmark-circle-outline'
                    : 'document-text-outline'
                }
                size={34}
                color={filter === 'active' ? palette.success : palette.textMuted}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {filter === 'active'
                ? t('alarms.emptyActiveTitle')
                : t('alarms.emptyHistoryTitle')}
            </Text>
            <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
              {filter === 'active'
                ? t('alarms.emptyActiveDesc')
                : t('alarms.emptyHistoryDesc')}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {visibleList.map((alarm) => (
              <AlarmCard key={alarm.id} alarm={alarm} />
            ))}
          </View>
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
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  list: {
    gap: 10,
  },
});
