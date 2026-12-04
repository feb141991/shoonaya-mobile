import { useMemo } from 'react';
import { ActivityIndicator, ScrollView, Switch, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { MIN_TOUCH_TARGET, TYPE, themeColor } from '@/lib/constants';
import { NAV_BAR_CLEARANCE } from '@/lib/nav-bar';
import { useEmailPreferences } from '@/hooks/useEmailPreferences';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { emailWordingCopy } from '@/lib/emailConsentCopy';

/**
 * Settings, Email: the two optional e-mail choices. Everything here is read from, and written to, the server (AGENTS 26): nothing is
 * stored on the device, a switch only moves after the server has recorded the change, and the screen follows the signed-in account.
 */
export default function EmailSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => themeColor(isDark), [isDark]);
  const { identityLoading, userId, prefs, loading, loadError, busy, saveError, load, change } = useEmailPreferences(language);

  const copy = emailWordingCopy(prefs?.policy.wordingVersion, 'en');
  const lastChanged = (() => {
    if (!prefs?.lastChangedAt) return null;
    const date = new Date(prefs.lastChangedAt);
    return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString();
  })();

  return (
    <Screen style={{ backgroundColor: theme.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + NAV_BAR_CLEARANCE + 20, gap: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <BackButton fallbackHref="/settings" handleHardwareBack />
        <Text accessibilityRole="header" style={{ ...TYPE.screenTitle, color: theme.text }}>Email</Text>

        {identityLoading || (userId !== null && loading && prefs === null && loadError === null) ? (
          <ActivityIndicator accessibilityLabel="Loading your email choices" color={theme.brand} style={{ marginTop: 24 }} />
        ) : userId === null ? (
          <EmptyState icon="mail" title="Sign in to manage email" subtitle="Email choices belong to your account." />
        ) : prefs === null ? (
          <EmptyState icon="wifi-off" title="Could not load your email choices" subtitle={loadError ?? 'Please try again.'} ctaLabel="Retry" onCta={() => { void load(); }} />
        ) : (
          <>
            <View style={{ gap: 12 }}>
              <SectionHeader label="Optional email" />
              <Card tone="auto" style={{ backgroundColor: theme.card, borderColor: theme.border, gap: 16 }}>
                <ChoiceRow
                  label={copy.festivals.label}
                  help={copy.festivals.help}
                  value={prefs.festivals}
                  busy={busy === 'festivals'}
                  disabled={busy !== null}
                  onChange={(next) => { void change('festivals', next); }}
                  theme={theme}
                />
                <ChoiceRow
                  label={copy.newsletter.label}
                  help={copy.newsletter.help}
                  value={prefs.newsletter}
                  busy={busy === 'newsletter'}
                  disabled={busy !== null}
                  onChange={(next) => { void change('newsletter', next); }}
                  theme={theme}
                />
              </Card>
            </View>

            {saveError ? (
              <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ ...TYPE.caption, color: theme.text, flexShrink: 1, lineHeight: 18 }}>
                {saveError}
              </Text>
            ) : null}

            <View style={{ gap: 6 }}>
              <Text style={{ ...TYPE.caption, color: theme.dim, flexShrink: 1, lineHeight: 18 }}>{copy.note}</Text>
              {lastChanged ? <Text style={{ ...TYPE.caption, color: theme.dim, flexShrink: 1, lineHeight: 18 }}>{`Last changed ${lastChanged}`}</Text> : null}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function ChoiceRow({
  label,
  help,
  value,
  busy,
  disabled,
  onChange,
  theme,
}: {
  label: string;
  help: string;
  value: boolean;
  busy: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
  theme: ReturnType<typeof themeColor>;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TOUCH_TARGET, opacity: disabled && !busy ? 0.6 : 1 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.label, color: theme.text, flexShrink: 1, lineHeight: 20 }}>{label}</Text>
        <Text style={{ ...TYPE.caption, color: theme.dim, marginTop: 2, flexShrink: 1, lineHeight: 18 }}>{help}</Text>
      </View>
      {busy ? <ActivityIndicator color={theme.brand} accessibilityLabel="Saving" /> : null}
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: theme.brand }}
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityHint={help}
        accessibilityState={{ checked: value, disabled, busy }}
      />
    </View>
  );
}
