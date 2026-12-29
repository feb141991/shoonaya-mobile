import { Text, useColorScheme, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useRouter, type Href } from 'expo-router';

import { IconTile } from '@/components/ui/IconTile';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { SacredIconName } from '@/components/ui/SacredIcon';
import { SHADOWS, TYPE, themeColor } from '@/lib/constants';

// Where to go from Bhakti: screens that neither the Explore grid nor the tab bar leads to. The row follows Home's
// Dharm Veer card. Every destination serves every tradition.
const CONTINUE_LINKS: { id: SacredIconName; glyph: keyof typeof Feather.glyphMap; title: string; description: string; href: Href }[] = [
  { id: 'pathshala', glyph: 'book-open', title: 'Today’s verse', description: 'Read it with its meaning', href: '/shloka' as Href },
  { id: 'panchang', glyph: 'calendar', title: 'Panchang', description: 'Tithi, timings and festivals', href: '/panchang' as Href },
  { id: 'nitya', glyph: 'sunrise', title: 'Nitya Karma', description: 'Your daily practice', href: '/nitya-karma' as Href },
  { id: 'live-darshan', glyph: 'video', title: 'Live Darshan', description: 'Watch from sacred places', href: '/live-darshan' as Href },
];

export function BhaktiContinueLinks() {
  const router = useRouter();
  const isDark = useColorScheme() === 'dark';
  const theme = themeColor(isDark);

  return (
    <View style={{ gap: 12 }}>
      <SectionHeader label="Continue your practice" />
      {CONTINUE_LINKS.map((link) => (
        <PressableSurface
          key={link.id}
          haptic="selection"
          accessibilityLabel={`${link.title}, ${link.description}`}
          onPress={() => router.push(link.href)}
          style={{
            borderRadius: 22,
            paddingHorizontal: 16,
            paddingVertical: 11,
            backgroundColor: theme.card,
            borderWidth: 1,
            borderColor: theme.premiumBorder,
            boxShadow: isDark ? SHADOWS.sm.dark : SHADOWS.sm.light,
          }}
        >
          {/* The row is its own View: a row direction on PressableSurface would shrink the content to its own width. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48 }}>
            <IconTile name={link.id} fallbackGlyph={link.glyph} size="md" color={theme.brand} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...TYPE.cardHeading, fontSize: 15, color: theme.text }}>{link.title}</Text>
              <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 17 }}>{link.description}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={theme.brand} />
          </View>
        </PressableSurface>
      ))}
    </View>
  );
}
