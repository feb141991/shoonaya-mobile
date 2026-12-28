/** @jsxImportSource react */
import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { WidgetCard } from '@/lib/widgets/cards';
import type { WidgetPalette } from '@/lib/widgets/palette';
import type { WidgetView } from '@/lib/widgets/sacredDays';

type Props = Partial<WidgetView> & { light?: WidgetPalette; dark?: WidgetPalette };

// Each function below runs alone inside the widget, without the rest of this file: everything it uses is declared in it.
// The app sends its colours with the text; the fallbacks, in the phone's own colours, are for a widget added before the
// app has ever been opened.
const NextDay = (props: Props, environment: WidgetEnvironment) => {
  'widget';
  const isDark = environment.colorScheme === 'dark';
  const colors = (isDark ? props.dark : props.light) ?? { background: 'clear', text: 'primary', dim: 'secondary', brand: 'secondary' };
  const first = props.items?.[0];
  const note = props.note || (first ? '' : 'Open Shoonaya to see your upcoming days');
  const url = widgetURL(props.url ?? 'shoonaya://vrat');

  if (environment.widgetFamily === 'accessoryInline') {
    return <Text modifiers={[url]}>{first ? `${first.name}: ${first.when}` : 'Shoonaya'}</Text>;
  }
  if (environment.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'leading' }), containerBackground('clear', 'widget'), url]}>
        <Text modifiers={[font({ size: 16, weight: 'semibold', design: 'serif' }), lineLimit(first ? 2 : 1), minimumScaleFactor(0.8)]}>{first ? first.name : 'Shoonaya'}</Text>
        <Text modifiers={[font({ size: 13 }), lineLimit(2)]}>{first ? first.when : note}</Text>
      </VStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'leading' }), containerBackground(colors.background, 'widget'), url]}>
      <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle(colors.brand), lineLimit(1)]}>{props.heading ?? 'Shoonaya'}</Text>
      <Spacer />
      {first ? <Text modifiers={[font({ size: 23, weight: 'semibold', design: 'serif' }), foregroundStyle(colors.text), lineLimit(3), minimumScaleFactor(0.7)]}>{first.name}</Text> : null}
      {first ? <Text modifiers={[font({ size: 14 }), foregroundStyle(colors.dim), lineLimit(1)]}>{first.when}</Text> : null}
      {note ? <Text modifiers={[font({ size: first ? 11 : 14 }), foregroundStyle(colors.dim), lineLimit(4)]}>{note}</Text> : null}
    </VStack>
  );
};

const ComingUp = (props: Props, environment: WidgetEnvironment) => {
  'widget';
  const isDark = environment.colorScheme === 'dark';
  const colors = (isDark ? props.dark : props.light) ?? { background: 'clear', text: 'primary', dim: 'secondary', brand: 'secondary' };
  const items = props.items ?? [];
  const note = props.note || (items.length ? '' : 'Open Shoonaya to see your upcoming days');
  return (
    <VStack alignment="leading" spacing={7} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'leading' }), containerBackground(colors.background, 'widget'), widgetURL(props.url ?? 'shoonaya://vrat')]}>
      <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle(colors.brand), lineLimit(1)]}>{props.listHeading ?? 'Shoonaya'}</Text>
      {items.map((item, index) => (
        <HStack key={`${index}`} spacing={10}>
          <Text modifiers={[font({ size: 18, weight: 'semibold', design: 'serif' }), foregroundStyle(colors.text), lineLimit(1), minimumScaleFactor(0.75)]}>{item.name}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 14 }), foregroundStyle(colors.dim), lineLimit(1)]}>{item.when}</Text>
        </HStack>
      ))}
      {note ? <Text modifiers={[font({ size: items.length ? 11 : 15 }), foregroundStyle(colors.dim), lineLimit(3)]}>{note}</Text> : null}
    </VStack>
  );
};

type CardProps = Partial<WidgetCard> & { light?: WidgetPalette; dark?: WidgetPalette };

// One function for the four card widgets (lib/widgets/cards.ts); it runs alone in the widget like the two above.
const CardView = (props: CardProps, environment: WidgetEnvironment) => {
  'widget';
  const isDark = environment.colorScheme === 'dark';
  const colors = (isDark ? props.dark : props.light) ?? { background: 'clear', text: 'primary', dim: 'secondary', brand: 'secondary' };
  const title = props.title ?? 'Shoonaya';
  const url = widgetURL(props.url ?? 'shoonaya://home');

  if (environment.widgetFamily === 'accessoryInline') {
    return <Text modifiers={[url]}>{title}</Text>;
  }
  if (environment.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'leading' }), containerBackground('clear', 'widget'), url]}>
        <Text modifiers={[font({ size: 15, weight: 'semibold', design: 'serif' }), lineLimit(2), minimumScaleFactor(0.8)]}>{title}</Text>
        <Text modifiers={[font({ size: 12 }), lineLimit(2)]}>{props.subtitle ?? ''}</Text>
      </VStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'leading' }), containerBackground(colors.background, 'widget'), url]}>
      <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(colors.brand), lineLimit(1)]}>{props.heading ?? 'Shoonaya'}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 21, weight: 'semibold', design: 'serif' }), foregroundStyle(colors.text), lineLimit(3), minimumScaleFactor(0.7)]}>{title}</Text>
      {props.subtitle ? <Text modifiers={[font({ size: 13 }), foregroundStyle(colors.dim), lineLimit(2)]}>{props.subtitle}</Text> : null}
      {props.bar ? <Text modifiers={[font({ size: 13 }), foregroundStyle(colors.brand), lineLimit(1)]}>{props.bar}</Text> : null}
      {props.detail ? <Text modifiers={[font({ size: 11 }), foregroundStyle(colors.dim), lineLimit(2)]}>{props.detail}</Text> : null}
    </VStack>
  );
};

export const DharmVeerWidget = createWidget<CardProps>('DharmVeerWidget', CardView);
export const PanchangWidget = createWidget<CardProps>('PanchangWidget', CardView);
export const SunWidget = createWidget<CardProps>('SunWidget', CardView);
export const JapaWidget = createWidget<CardProps>('JapaWidget', CardView);
export const NextDayWidget = createWidget<Props>('NextDayWidget', NextDay);
export const ComingUpWidget = createWidget<Props>('ComingUpWidget', ComingUp);
