import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { PanchangData } from '@sangam/panchang-engine';

import { GlassCard } from '@/components/panchang/PanchangRow';
import { FEATURE_COLORS, FONTS, OVERLAYS, themeColor } from '@/lib/constants';
import { glossaryTextForTerm } from '@/lib/glossary';

type Props = {
  panchang: PanchangData;
  isDark: boolean;
};

type LimbItem = {
  key: 'Tithi' | 'Nakshatra' | 'Yoga' | 'Karana' | 'Vara';
  emoji: string;
  label: string;
  value: string;
  sub?: string;
};

/**
 * Always-visible 5-Limb (Pancha-Anga) Bento grid replacing the previously
 * collapsed Panchang details accordion. Each limb expands inline to reveal its
 * classical meaning from the shared glossary (lib/glossary.ts).
 */
export function PanchaAngaBento({ panchang, isDark }: Props) {
  const theme = themeColor(isDark);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const toggle = (key: string) => setOpenKey((cur) => (cur === key ? null : key));

  const limbs: LimbItem[] = [
    {
      key: 'Tithi',
      emoji: '⏳',
      label: 'Tithi · Lunar Day',
      value: panchang.tithi,
      sub: panchang.tithiUpto ? `${panchang.paksha} Paksha · upto ${panchang.tithiUpto}` : `${panchang.paksha} Paksha`,
    },
    {
      key: 'Nakshatra',
      emoji: '⭐',
      label: 'Nakshatra',
      value: panchang.nakshatra,
      sub: panchang.nakshatraUpto ? `upto ${panchang.nakshatraUpto}` : undefined,
    },
    {
      key: 'Yoga',
      emoji: '🕉️',
      label: 'Yoga',
      value: panchang.yoga,
      sub: panchang.yogaUpto ? `upto ${panchang.yogaUpto}` : undefined,
    },
    {
      key: 'Karana',
      emoji: '🌓',
      label: 'Karana',
      value: panchang.karana,
      sub: panchang.karanaUpto ? `upto ${panchang.karanaUpto}` : undefined,
    },
    {
      key: 'Vara',
      emoji: '☀️',
      label: 'Vara',
      value: panchang.vara,
      sub: `Samvat ${panchang.samvatYear}`,
    },
  ];

  const featured = limbs[0];
  const pairs: [LimbItem, LimbItem][] = [
    [limbs[1], limbs[2]],
    [limbs[3], limbs[4]],
  ];

  const renderTile = (item: LimbItem, fullWidth: boolean) => {
    const expanded = openKey === item.key;
    const info = glossaryTextForTerm(item.key) ?? undefined;
    return (
      <Pressable
        key={item.key}
        onPress={() => toggle(item.key)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${item.label}: ${item.value}${item.sub ? `, ${item.sub}` : ''}`}
        style={{
          flex: fullWidth ? undefined : 1,
          minWidth: 0,
          minHeight: fullWidth ? 68 : 88,
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 12,
          backgroundColor: isDark ? OVERLAYS.white[0.06] : theme.cardSoft,
          borderWidth: expanded ? 1.5 : 1,
          borderColor: expanded ? theme.brand : isDark ? OVERLAYS.white[0.1] : theme.borderSoft,
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 14 }}>{item.emoji}</Text>
            <Text
              style={{
                fontFamily: FONTS.sansSemiBold,
                fontSize: 10,
                lineHeight: 14,
                letterSpacing: 0.9,
                textTransform: 'uppercase',
                color: isDark ? OVERLAYS.white[0.5] : theme.dim,
                flex: 1,
              }}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </View>
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDark ? OVERLAYS.white[0.1] : theme.card,
              borderWidth: 1,
              borderColor: isDark ? OVERLAYS.white[0.2] : theme.border,
            }}
          >
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, color: theme.brandStrong }}>i</Text>
          </View>
        </View>

        <View style={{ gap: 2 }}>
          <Text
            style={{
              fontFamily: fullWidth ? FONTS.serifBold : FONTS.sansSemiBold,
              fontSize: fullWidth ? 20 : 14,
              lineHeight: fullWidth ? 25 : 20,
              color: theme.text,
            }}
          >
            {item.value}
          </Text>
          {item.sub ? (
            <Text
              style={{
                fontFamily: FONTS.sans,
                fontSize: 11,
                lineHeight: 16,
                color: isDark ? OVERLAYS.white[0.55] : theme.dim,
              }}
            >
              {item.sub}
            </Text>
          ) : null}
        </View>

        {expanded && info ? (
          <View
            style={{
              marginTop: 4,
              paddingTop: 8,
              borderTopWidth: 1,
              borderTopColor: isDark ? OVERLAYS.white[0.1] : theme.border,
            }}
          >
            <Text
              style={{
                fontFamily: FONTS.sans,
                fontSize: 11.5,
                lineHeight: 17,
                color: isDark ? FEATURE_COLORS.panchang.guidanceText : theme.dim,
              }}
            >
              {info}
            </Text>
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <GlassCard isDark={isDark}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text
          style={{
            fontFamily: FONTS.sansSemiBold,
            fontSize: 10,
            lineHeight: 14,
            letterSpacing: 1.1,
            textTransform: 'uppercase',
            color: isDark ? OVERLAYS.white[0.4] : theme.dim,
            flex: 1,
          }}
        >
          Pancha-Anga · 5 Sacred Limbs
        </Text>
        <Text style={{ fontFamily: FONTS.sans, fontSize: 11, lineHeight: 15, color: theme.brandStrong }}>
          Tap any limb to learn
        </Text>
      </View>

      {renderTile(featured, true)}

      {pairs.map(([left, right], rowIdx) => (
        <View key={rowIdx} style={{ flexDirection: 'row', gap: 10, alignItems: 'stretch' }}>
          {renderTile(left, false)}
          {renderTile(right, false)}
        </View>
      ))}
    </GlassCard>
  );
}
