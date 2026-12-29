import { Pressable, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';

import { RitualWindowNote } from '@/components/calendar/RitualWindowNote';
import type { WhyTodayObservance } from '@/components/calendar/WhyTodayModal';
import { GlassCard } from '@/components/panchang/PanchangRow';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { FONTS, OVERLAYS, themeColor } from '@/lib/constants';
import { RASHI_MAP } from '@/lib/jyotish';

type Tradition = 'hindu' | 'sikh' | 'buddhist' | 'jain' | 'all';
export type PanchangFestivalItem = WhyTodayObservance & {
  kind: 'major' | 'vrat' | 'regional';
  tradition: Tradition;
};

type Props = {
  isDark: boolean;
  rashi: string | null;
  showRashiPicker: boolean;
  rashiPromptEligible: boolean;
  savingRashi: boolean;
  loadingFestivals: boolean;
  timezone: string;
  festivals: PanchangFestivalItem[];
  onOpenRashiphala: () => void;
  onOpenKundali: () => void;
  onShowRashiPicker: () => void;
  onHideRashiPicker: () => void;
  onDismissRashiPrompt: () => void;
  onSaveRashi: (key: string) => void;
  onSelectFestival: (festival: PanchangFestivalItem) => void;
};

/**
 * Secondary Bento cards below Pancha-Anga: side-by-side Rashiphala and Vedic
 * Kundali entry tiles, inline Rashi prompt/picker, and upcoming festivals.
 */
export function PanchangCardsSection({
  isDark,
  rashi,
  showRashiPicker,
  rashiPromptEligible,
  savingRashi,
  loadingFestivals,
  timezone,
  festivals,
  onOpenRashiphala,
  onOpenKundali,
  onShowRashiPicker,
  onHideRashiPicker,
  onDismissRashiPrompt,
  onSaveRashi,
  onSelectFestival,
}: Props) {
  const theme = themeColor(isDark);
  const rashiObj = rashi ? RASHI_MAP[rashi.toLowerCase()] : null;

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'stretch' }}>
        <GlassCard isDark={isDark} style={{ flex: 1, padding: 0, overflow: 'hidden', gap: 0 }}>
          <PressableSurface
            accessibilityLabel="Open your Rashiphala reading"
            onPress={onOpenRashiphala}
            style={{ minHeight: 96, padding: 14, justifyContent: 'space-between', gap: 8 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 19 }}>{rashiObj ? rashiObj.symbol : '✨'}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={theme.dim} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={{ color: theme.text, fontFamily: FONTS.serifBold, fontSize: 17, lineHeight: 22 }}>
                Rashiphala
              </Text>
              <Text numberOfLines={2} style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 11.5, lineHeight: 16 }}>
                {rashiObj ? `${rashiObj.sa} · Today` : 'Personalised outlook'}
              </Text>
            </View>
          </PressableSurface>
          {rashi && !showRashiPicker ? (
            <Pressable onPress={onShowRashiPicker} hitSlop={8} style={{ paddingHorizontal: 14, paddingBottom: 10 }}>
              <Text style={{ color: theme.brandStrong, fontFamily: FONTS.sansSemiBold, fontSize: 10.5, textDecorationLine: 'underline' }}>
                Change Rashi
              </Text>
            </Pressable>
          ) : null}
        </GlassCard>

        <GlassCard isDark={isDark} style={{ flex: 1, padding: 0, overflow: 'hidden', gap: 0 }}>
          <PressableSurface
            accessibilityLabel="Generate your Vedic Kundali birth chart"
            onPress={onOpenKundali}
            style={{ minHeight: 96, padding: 14, justifyContent: 'space-between', gap: 8 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 19 }}>🛕</Text>
              </View>
              <Feather name="chevron-right" size={18} color={theme.dim} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={{ color: theme.text, fontFamily: FONTS.serifBold, fontSize: 17, lineHeight: 22 }}>
                Vedic Kundali
              </Text>
              <Text numberOfLines={2} style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 11.5, lineHeight: 16 }}>
                Natal & transit chart
              </Text>
            </View>
          </PressableSurface>
        </GlassCard>
      </View>

      {showRashiPicker || (!rashi && rashiPromptEligible) ? (
        <GlassCard isDark={isDark}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: theme.brandStrong, fontFamily: FONTS.sansSemiBold, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, flex: 1 }}>
              {rashi ? 'Change your Rashi' : '✦ Set your Rashi for personalised readings'}
            </Text>
            {rashi && showRashiPicker ? (
              <Pressable onPress={onHideRashiPicker} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 12, textDecorationLine: 'underline' }}>Cancel</Text>
              </Pressable>
            ) : !rashi ? (
              <Pressable onPress={onDismissRashiPrompt} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 12 }}>Not now</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {Object.entries(RASHI_MAP).map(([key, r]) => {
              const isSelected = rashi === key;
              return (
                <Pressable
                  key={key}
                  disabled={savingRashi}
                  onPress={() => onSaveRashi(key)}
                  style={{
                    width: '23%',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 12,
                    minHeight: 64,
                    borderRadius: 12,
                    borderWidth: 1,
                    backgroundColor: isSelected ? theme.brandSoft : theme.cardSoft,
                    borderColor: isSelected ? theme.brand : theme.borderSoft,
                  }}
                >
                  <Text style={{ fontSize: 20 }}>{r.symbol}</Text>
                  <Text style={{ marginTop: 6, color: isSelected ? theme.brandStrong : theme.dim, fontFamily: FONTS.sansSemiBold, fontSize: 10 }}>
                    {r.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>
      ) : null}

      <GlassCard isDark={isDark}>
        <Text style={{ color: theme.text, fontFamily: FONTS.serifBold, fontSize: 19, lineHeight: 24 }}>Upcoming festivals</Text>
        {festivals.length === 0 ? (
          <Text style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 13 }}>
            {loadingFestivals ? 'Loading upcoming observances…' : 'No upcoming observances loaded.'}
          </Text>
        ) : (
          festivals
            .filter((f, idx, arr) => arr.findIndex((o) => o.date === f.date && o.slug === f.slug) === idx)
            .slice(0, 8)
            .map((festival, i) => (
              <PressableSurface
                key={`${festival.date}-${festival.slug}-${i}`}
                onPress={() => onSelectFestival(festival)}
                accessibilityLabel={`Why ${festival.display_name} is on ${festival.date}`}
                style={{
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: isDark ? OVERLAYS.white[0.08] : theme.borderSoft,
                  backgroundColor: isDark ? OVERLAYS.white[0.05] : theme.cardSoft,
                  padding: 12,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: theme.text, fontFamily: FONTS.sansSemiBold, fontSize: 14, lineHeight: 20 }}>
                    {festival.emoji} {festival.display_name}
                  </Text>
                  <Text style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 11, lineHeight: 16, marginTop: 2 }}>
                    {festival.status === 'unresolved'
                      ? 'Date under review'
                      : festival.monthLabel
                        ? `${festival.date} · ${festival.monthLabel.formattedLabel}`
                        : festival.date}
                  </Text>
                  {festival.status !== 'unresolved' ? (
                    <RitualWindowNote observance={festival} timeZone={festival.location?.tz ?? timezone} />
                  ) : null}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ color: theme.brandStrong, fontFamily: FONTS.sansSemiBold, fontSize: 10 }}>{festival.kind.toUpperCase()}</Text>
                  {festival.status === 'unresolved' ? (
                    <Text style={{ color: theme.brandStrong, fontFamily: FONTS.sansSemiBold, fontSize: 9 }}>UNDER REVIEW</Text>
                  ) : null}
                  {festival.status !== 'unresolved' && festival.alternatives && festival.alternatives.length > 0 ? (
                    <Text style={{ color: theme.brandStrong, fontFamily: FONTS.sansSemiBold, fontSize: 9 }}>VARIANTS</Text>
                  ) : null}
                </View>
              </PressableSurface>
            ))
        )}
      </GlassCard>

      <View
        style={{
          borderRadius: 14,
          padding: 12,
          borderWidth: 1,
          borderColor: theme.border,
          backgroundColor: theme.cardSoft,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          marginTop: 8,
          marginBottom: 16,
        }}
      >
        <Feather name="globe" size={16} color={theme.dim} style={{ flexShrink: 0 }} />
        <Text style={{ flex: 1, color: theme.dim, fontFamily: FONTS.sans, fontSize: 11, lineHeight: 16 }}>
          Observance dates and timings depend on tradition and location. Verify calculations locally.
        </Text>
      </View>
    </>
  );
}
