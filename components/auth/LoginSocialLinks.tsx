import { Alert, Linking, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { MIN_TOUCH_TARGET, SOCIAL_LINKS } from '@/lib/constants';

const links = [
  { name: 'youtube', icon: 'youtube-play', label: 'Shoonaya on YouTube' },
  { name: 'pinterest', icon: 'pinterest', label: 'Shoonaya on Pinterest' },
  { name: 'instagram', icon: 'instagram', label: 'Shoonaya on Instagram' },
  { name: 'facebook', icon: 'facebook-square', label: 'Shoonaya on Facebook' },
  { name: 'linkedin', icon: 'linkedin-square', label: 'Shoonaya on LinkedIn' },
  { name: 'email', icon: 'envelope-o', label: 'Email Shoonaya Support' },
] as const;

export function LoginSocialLinks({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 6 }}>
      {links.map(({ name, icon, label }) => (
        <PressableSurface
          key={name}
          haptic="selection"
          accessibilityRole="link"
          accessibilityLabel={label}
          hitSlop={8}
          onPress={() => {
            void Linking.openURL(SOCIAL_LINKS[name]).catch(() => {
              Alert.alert('Could not open link', 'Please try again or open the link in your browser.');
            });
          }}
          style={{ minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' }}
        >
          <FontAwesome name={icon} size={17} color={color} />
        </PressableSurface>
      ))}
    </View>
  );
}
