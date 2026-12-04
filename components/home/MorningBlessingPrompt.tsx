import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, Text, useColorScheme, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { ShoonayaShareCard } from '@/components/share/ShoonayaShareCard';
import { COLORS, MIN_TOUCH_TARGET, RADII, TYPE } from '@/lib/constants';
import { captureAppIdentity, useAppIdentity } from '@/lib/appIdentity';
import { resolveMorningBlessing, buildMorningBlessingMessage, type MorningBlessingInput } from '@/lib/morningBlessing';
import { dismissMorningBlessing, readMorningBlessingDismissal } from '@/lib/morningBlessingStorage';
import { shareCapturedShoonayaCard } from '@/lib/share-card';

const COPY = {
  en: { title: 'Morning reflection', share: 'Share morning reflection', dismiss: 'Dismiss morning reflection', preparing: 'Preparing reflection…', error: 'Could not share reflection', retry: 'Please try again.' },
  hi: { title: 'प्रातः चिंतन', share: 'प्रातः चिंतन साझा करें', dismiss: 'प्रातः चिंतन हटाएं', preparing: 'चिंतन तैयार हो रहा है…', error: 'चिंतन साझा नहीं हो सका', retry: 'कृपया फिर प्रयास करें।' },
  pa: { title: 'ਸਵੇਰ ਦਾ ਚਿੰਤਨ', share: 'ਸਵੇਰ ਦਾ ਚਿੰਤਨ ਸਾਂਝਾ ਕਰੋ', dismiss: 'ਸਵੇਰ ਦਾ ਚਿੰਤਨ ਹਟਾਓ', preparing: 'ਚਿੰਤਨ ਤਿਆਰ ਹੋ ਰਿਹਾ ਹੈ…', error: 'ਚਿੰਤਨ ਸਾਂਝਾ ਨਹੀਂ ਹੋ ਸਕਿਆ', retry: 'ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।' },
};

export type MorningBlessingPromptProps = Omit<MorningBlessingInput, 'activeUserId'>;

export function MorningBlessingPrompt(props: MorningBlessingPromptProps) {
  const identity = useAppIdentity();
  const copy = COPY[props.language];
  const [now, setNow] = useState(() => new Date());
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const shareCardRef = useRef<View | null>(null);
  const shareInFlight = useRef(false);
  const mounted = useRef(false);
  const locallyDismissed = useRef<string | null>(null);
  const isDark = useColorScheme() === 'dark';
  const accent = isDark ? COLORS.brandGoldDark : COLORS.brandGoldLight;
  const content = resolveMorningBlessing({ ...props, activeUserId: identity.kind === 'authenticated' ? identity.userId : null }, now);
  const contentKey = content ? `${content.contextKey}:${content.date}` : null;

  useEffect(() => {
    mounted.current = true;
    const refresh = () => setNow(new Date());
    const interval = setInterval(refresh, 30_000);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => { mounted.current = false; clearInterval(interval); subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!content || !contentKey) return;
    const lease = captureAppIdentity();
    let cancelled = false;
    void readMorningBlessingDismissal(lease.identity, content).then((dismissed) => {
      if (cancelled || !lease.isCurrent()) return;
      setDismissedKey(dismissed || locallyDismissed.current === contentKey ? contentKey : null);
      setCheckedKey(contentKey);
    });
    return () => { cancelled = true; };
    // Primitive key includes owner, profile context, content source and local date.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey]);

  const dismiss = useCallback(() => {
    if (!content || !contentKey) return;
    locallyDismissed.current = contentKey;
    setDismissedKey(contentKey);
    void dismissMorningBlessing(identity, content); // helper handles failures; dismissal stays local for this mount
  }, [content, contentKey, identity]);

  const share = useCallback(async () => {
    if (!content || shareInFlight.current) return;
    const lease = captureAppIdentity();
    if (lease.identity.kind !== 'authenticated' || lease.identity.userId !== props.ownerUserId) return;
    // Recheck the window and profile date at the moment of sharing, not only at the last timer tick.
    const current = resolveMorningBlessing({ ...props, activeUserId: lease.identity.userId });
    if (!current || `${current.contextKey}:${current.date}` !== contentKey) return;
    shareInFlight.current = true;
    setSharing(true);
    try {
      if (!lease.isCurrent()) return;
      await shareCapturedShoonayaCard(shareCardRef, {
        fileName: 'shoonaya-morning-reflection.png', dialogTitle: copy.share,
        fallbackMessage: buildMorningBlessingMessage(current),
      });
    } catch {
      if (lease.isCurrent()) Alert.alert(copy.error, copy.retry);
    } finally {
      shareInFlight.current = false;
      if (mounted.current) setSharing(false);
    }
  }, [content, contentKey, copy, props]);

  if (!content || !contentKey || checkedKey !== contentKey || dismissedKey === contentKey) return null;

  return (
    <View style={{ marginBottom: 16 }}>
      <View style={{ padding: 16, gap: 12, borderRadius: RADII.xl, borderWidth: 1,
        backgroundColor: isDark ? COLORS.homeSoftDark : COLORS.homeSoftLight,
        borderColor: isDark ? COLORS.premiumBorderDark : COLORS.premiumBorderLight }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ ...TYPE.label, color: accent }}>{copy.title}</Text>
            <Text style={{ ...TYPE.body, color: isDark ? COLORS.creamBg : COLORS.ink }}>{content.title} · {content.cityName}</Text>
          </View>
          <PressableSurface haptic="selection" accessibilityLabel={copy.dismiss} onPress={dismiss}
            style={{ minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="x" size={18} color={accent} />
          </PressableSurface>
        </View>
        <Text numberOfLines={3} style={{ ...TYPE.body, color: isDark ? COLORS.textDimDark : COLORS.textDimLight }}>{content.caption}</Text>
        <Text style={{ ...TYPE.caption, color: isDark ? COLORS.textDimDark : COLORS.textDimLight }}>{content.source}</Text>
        <PressableSurface haptic="selection" accessibilityLabel={copy.share} disabled={sharing}
          onPress={() => { void share(); }} style={{ minHeight: MIN_TOUCH_TARGET, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ ...TYPE.label, color: accent }}>{sharing ? copy.preparing : copy.share}</Text>
        </PressableSurface>
      </View>
      <View testID="morning-reflection-capture" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        collapsable={false} style={styles.capture}>
        <ShoonayaShareCard ref={shareCardRef} data={{ tradition: content.tradition, layout: 'sacredText',
          headlineValue: content.title, title: copy.title, subtitle: `${content.cityName} · ${content.date}`,
          caption: content.caption, source: content.source, footer: 'Shoonaya · shoonaya.com/get' }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ capture: { position: 'absolute', left: -10_000, top: 0, opacity: 1 } });
