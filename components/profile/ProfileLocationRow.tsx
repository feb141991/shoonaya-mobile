import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';

import { PressableSurface } from '@/components/ui/PressableSurface';
import { captureAppIdentity, type AppIdentity } from '@/lib/appIdentity';
import { COLORS, TYPE, themeColor } from '@/lib/constants';
import { requestAndSyncDeviceLocation } from '@/lib/locationSync';

// The profile's "use my location" row. It always says how a tap ended: finding the same city again used to change
// nothing on screen, which looks the same as a button that does nothing. Give it `key={profileId}` so another
// account never sees this one's message.
export function ProfileLocationRow({ profileId, city, isDark, onUpdated }: {
  profileId: string;
  city: string | null | undefined;
  isDark: boolean;
  onUpdated: (city: string, identity: AppIdentity) => void;
}) {
  const theme = themeColor(isDark);
  const [syncing, setSyncing] = useState(false);
  const [note, setNote] = useState<{ text: string; failed: boolean } | null>(null);

  const update = async () => {
    if (syncing) return;
    const { identity, isCurrent } = captureAppIdentity();
    if (identity.kind !== 'authenticated' || identity.userId !== profileId) return;
    setSyncing(true);
    setNote(null);
    const result = await requestAndSyncDeviceLocation(profileId);
    if (!isCurrent()) return;
    if (result.ok) {
      onUpdated(result.city, identity);
      setNote({ text: `Updated: ${result.city}`, failed: false });
    } else {
      setNote({ text: result.reason, failed: true });
    }
    setSyncing(false);
  };

  return (
    <PressableSurface
      haptic="selection"
      accessibilityLabel={city ? `Location: ${city}. Tap to update.` : 'Set your location'}
      onPress={() => { void update(); }}
      style={{
        minHeight: 68,
        borderRadius: 16,
        backgroundColor: theme.glass,
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: theme.brandSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Feather name="map-pin" size={20} color={theme.dim} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ ...TYPE.caption, color: theme.dim }}>Location</Text>
        <Text style={{ ...TYPE.label, color: theme.text }}>
          {city || 'Not set'}
        </Text>
        <Text accessibilityLiveRegion="polite" style={{ ...TYPE.caption, color: note?.failed ? COLORS.danger : theme.dim }}>
          {note?.text ?? 'Used for accurate Panchang & sunrise times'}
        </Text>
      </View>
      {syncing ? (
        <ActivityIndicator color={theme.brand} />
      ) : (
        <Feather name="crosshair" size={22} color={theme.text} />
      )}
    </PressableSurface>
  );
}
