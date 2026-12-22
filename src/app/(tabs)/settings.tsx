import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useActivePlant, usePlants } from '@/hooks/useSolarData';
import { formatDateTime, formatTimeShort } from '@/i18n';
import { loadWidgetSyncStatus, type WidgetSyncStatus } from '@/storage/iosWidgetBridge';
import type { LanguageSetting, PowerUnitSetting, ThemeSetting } from '@/types/solar';
import { refreshSolarWidgetFromApi } from '@/widgets/backgroundRefresh';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    palette,
    languageSetting,
    resolvedLanguage,
    themeSetting,
    powerUnit,
    alarmNotificationsEnabled,
    setLanguageSetting,
    setThemeSetting,
    setPowerUnit,
    setAlarmNotificationsEnabled,
  } = usePreferences();

  const { session, selectPlant, setDemoIncludeBattery, signOut, usesEnvCredentials } = useAuth();
  const { data: plants } = usePlants();
  const activePlant = useActivePlant();
  const [refreshingWidget, setRefreshingWidget] = React.useState(false);
  const [widgetSyncStatus, setWidgetSyncStatus] = React.useState<WidgetSyncStatus | null>(null);

  const reloadWidgetSyncStatus = useCallback(async () => {
    const status = await loadWidgetSyncStatus();
    setWidgetSyncStatus(status);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reloadWidgetSyncStatus();
    }, [reloadWidgetSyncStatus])
  );

  const handleRefreshWidget = async () => {
    setRefreshingWidget(true);
    try {
      const ok = await refreshSolarWidgetFromApi('app');
      await reloadWidgetSyncStatus();
      Alert.alert(
        t('settings.widgetsSection'),
        ok ? t('settings.widgetsRefreshed') : t('settings.widgetsRefreshFailed')
      );
    } catch {
      await reloadWidgetSyncStatus();
      Alert.alert(t('settings.widgetsSection'), t('settings.widgetsRefreshFailed'));
    } finally {
      setRefreshingWidget(false);
    }
  };

  const widgetSyncLabel = React.useMemo(() => {
    if (!widgetSyncStatus) return t('settings.widgetsNeverSynced');
    const date = new Date(widgetSyncStatus.updatedAt);
    const now = new Date();
    const isSameDay =
      !Number.isNaN(date.getTime()) &&
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    const timeStr = isSameDay
      ? formatTimeShort(widgetSyncStatus.updatedAt, resolvedLanguage)
      : formatDateTime(widgetSyncStatus.updatedAt, resolvedLanguage);
    const sourceLabel =
      widgetSyncStatus.source === 'widgetkit'
        ? t('settings.widgetsSourceWidgetKit')
        : widgetSyncStatus.source === 'background'
          ? t('settings.widgetsSourceBackground')
          : t('settings.widgetsSourceApp');
    return `${timeStr} · ${sourceLabel}`;
  }, [widgetSyncStatus, resolvedLanguage, t]);

  const handleToggleNotifications = async (next: boolean) => {
    const ok = await setAlarmNotificationsEnabled(next);
    if (next && !ok) {
      Alert.alert(t('settings.alarmNotifications'), t('settings.notificationsDenied'));
    }
  };

  const handleSignOut = () => {
    Alert.alert(t('settings.signOutConfirmTitle'), t('settings.signOutConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.signOut'),
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/login');
        },
      },
    ]);
  };

  const modeLabel =
    session?.mode === 'oauth2'
      ? t('settings.modeOAuth2')
      : session?.mode === 'openapi_v1'
        ? t('settings.modeOpenApiV1')
        : t('settings.modeDemo');

  const renderChipRow = <T extends string>(
    options: { value: T; label: string }[],
    selected: T,
    onSelect: (val: T) => void
  ) => (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const active = opt.value === selected;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? palette.primary : palette.surfaceElevated,
                borderColor: active ? palette.primary : palette.border,
              },
            ]}>
            <Text
              style={[
                styles.chipText,
                { color: active ? palette.primaryText : palette.text },
              ]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.screenTitle, { color: palette.text }]}>
          {t('settings.title')}
        </Text>

        {/* Language & Appearance */}
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          {t('settings.appearanceSection')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.group}>
            <Text style={[styles.itemTitle, { color: palette.text }]}>
              {t('settings.language')}
            </Text>
            {renderChipRow<LanguageSetting>(
              [
                { value: 'system', label: t('settings.languageSystem') },
                { value: 'sr', label: t('settings.languageSr') },
                { value: 'en', label: t('settings.languageEn') },
              ],
              languageSetting,
              (val) => void setLanguageSetting(val)
            )}
          </View>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <View style={styles.group}>
            <Text style={[styles.itemTitle, { color: palette.text }]}>
              {t('settings.theme')}
            </Text>
            {renderChipRow<ThemeSetting>(
              [
                { value: 'system', label: t('settings.themeSystem') },
                { value: 'light', label: t('settings.themeLight') },
                { value: 'dark', label: t('settings.themeDark') },
              ],
              themeSetting,
              (val) => void setThemeSetting(val)
            )}
          </View>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <View style={styles.group}>
            <Text style={[styles.itemTitle, { color: palette.text }]}>
              {t('settings.powerUnit')}
            </Text>
            {renderChipRow<PowerUnitSetting>(
              [
                { value: 'auto', label: t('settings.powerUnitAuto') },
                { value: 'kw', label: t('settings.powerUnitKw') },
              ],
              powerUnit,
              (val) => void setPowerUnit(val)
            )}
          </View>
        </View>

        {/* Notifications */}
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          {t('settings.notificationsSection')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.itemTitle, { color: palette.text }]}>
                {t('settings.alarmNotifications')}
              </Text>
              <Text style={[styles.itemDesc, { color: palette.textSecondary }]}>
                {t('settings.alarmNotificationsDesc')}
              </Text>
            </View>
            <Switch
              value={alarmNotificationsEnabled}
              onValueChange={(v) => void handleToggleNotifications(v)}
              trackColor={{ false: palette.border, true: palette.primary }}
            />
          </View>
        </View>

        {/* Connection */}
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          {t('settings.connectionSection')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.infoRow}>
            <Text style={[styles.infoKey, { color: palette.textSecondary }]}>
              {t('settings.connectionMode')}
            </Text>
            <Text style={[styles.infoVal, { color: palette.text }]}>{modeLabel}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <View style={styles.infoRow}>
            <Text style={[styles.infoKey, { color: palette.textSecondary }]}>
              {t('settings.gateway')}
            </Text>
            <Text style={[styles.infoVal, { color: palette.text }]}>
              {(session?.gateway ?? 'eu').toUpperCase()}
            </Text>
          </View>

          {plants && plants.length > 1 && (
            <>
              <View style={[styles.divider, { backgroundColor: palette.border }]} />
              <View style={styles.group}>
                <Text style={[styles.itemTitle, { color: palette.text }]}>
                  {t('settings.plant')}
                </Text>
                {renderChipRow(
                  plants.map((p) => ({ value: p.id, label: p.name })),
                  activePlant?.id ?? plants[0].id,
                  (id) => void selectPlant(id)
                )}
              </View>
            </>
          )}

          {session?.mode === 'demo' && (
            <>
              <View style={[styles.divider, { backgroundColor: palette.border }]} />
              <View style={styles.switchRow}>
                <View style={styles.switchTextWrap}>
                  <Text style={[styles.itemTitle, { color: palette.text }]}>
                    {t('settings.demoBatteryToggle')}
                  </Text>
                  <Text style={[styles.itemDesc, { color: palette.textSecondary }]}>
                    {t('settings.demoBatteryDesc')}
                  </Text>
                </View>
                <Switch
                  value={Boolean(session.demoIncludeBattery)}
                  onValueChange={(v) => void setDemoIncludeBattery(v)}
                  trackColor={{ false: palette.border, true: palette.battery }}
                />
              </View>
            </>
          )}

          {!usesEnvCredentials && (
          <>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <Pressable
            onPress={() => router.push('/login')}
            style={styles.actionRow}>
            <Ionicons name="key-outline" size={18} color={palette.primary} />
            <Text style={[styles.actionText, { color: palette.primary }]}>
              {t('settings.reconfigureConnection')}
            </Text>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <Pressable onPress={handleSignOut} style={styles.actionRow}>
            <Ionicons name="log-out-outline" size={18} color={palette.danger} />
            <Text style={[styles.actionText, { color: palette.danger }]}>
              {t('settings.signOut')}
            </Text>
          </Pressable>
          </>
          )}
        </View>

        {/* Widgets section */}
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          {t('settings.widgetsSection')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.widgetNoteRow}>
            <Ionicons name="grid-outline" size={20} color={palette.primary} />
            <Text style={[styles.itemDesc, { color: palette.textSecondary, flex: 1 }]}>
              {t('settings.widgetsPrepared')}
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <View style={styles.infoRow}>
            <Text style={[styles.infoKey, { color: palette.textSecondary }]}>
              {t('settings.widgetsLastSync')}
            </Text>
            <Text style={[styles.infoVal, { color: palette.text }]}>{widgetSyncLabel}</Text>
          </View>
          {widgetSyncStatus && !widgetSyncStatus.ok && widgetSyncStatus.error ? (
            <Text style={[styles.itemDesc, { color: palette.danger }]}>
              {t('settings.widgetsSyncError', { error: widgetSyncStatus.error })}
            </Text>
          ) : null}
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <Pressable
            onPress={handleRefreshWidget}
            disabled={refreshingWidget}
            style={styles.actionRow}>
            <Ionicons name="refresh-outline" size={18} color={palette.primary} />
            <Text style={[styles.actionText, { color: palette.primary }]}>
              {refreshingWidget ? t('settings.widgetsRefreshing') : t('settings.widgetsRefreshNow')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 10,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 8,
    marginLeft: 4,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  group: {
    gap: 8,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  divider: {
    height: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  infoKey: {
    fontSize: 13,
  },
  infoVal: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  widgetNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
