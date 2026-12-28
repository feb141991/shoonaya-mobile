/** @jsxImportSource react */
import { FlexWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import type { WidgetPalette } from '@/lib/widgets/palette';
import type { WidgetCard } from '@/lib/widgets/cards';
import type { WidgetView } from '@/lib/widgets/sacredDays';

const SERIF = 'CormorantGaramond_700Bold';

export function SacredDaysWidget({ view, wide, colors }: { view: WidgetView; wide: boolean; colors: WidgetPalette }) {
  const color = (name: keyof WidgetPalette) => colors[name] as ColorProp;
  const items = wide ? view.items : view.items.slice(0, 1);
  const heading = wide ? view.listHeading : view.heading;
  const spoken = items.length ? items.map((item) => `${item.name}, ${item.when}`).join('. ') : view.note;
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: view.url }}
      accessibilityLabel={`${heading}. ${spoken}`}
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: color('background'), borderRadius: 24, padding: 16, flexDirection: 'column', justifyContent: 'space-between' }}
    >
      <TextWidget text={heading} maxLines={1} style={{ fontSize: 13, fontWeight: '500', color: color('brand') }} />
      {items.map((item, index) => wide ? (
        <FlexWidget key={index} style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexGap: 10 }}>
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget text={item.name} maxLines={1} truncate="END" style={{ fontSize: 20, fontFamily: SERIF, color: color('text') }} />
          </FlexWidget>
          <TextWidget text={item.when} maxLines={1} style={{ fontSize: 14, color: color('dim') }} />
        </FlexWidget>
      ) : (
        <FlexWidget key={index} style={{ width: 'match_parent', flexDirection: 'column' }}>
          <TextWidget text={item.name} maxLines={2} truncate="END" style={{ fontSize: 24, fontFamily: SERIF, color: color('text') }} />
          <TextWidget text={item.when} maxLines={1} style={{ fontSize: 14, color: color('dim') }} />
        </FlexWidget>
      ))}
      {view.note ? <TextWidget text={view.note} maxLines={3} style={{ fontSize: items.length ? 11 : 14, color: color('dim') }} /> : null}
    </FlexWidget>
  );
}

/** Dharm Veer, Panchang, sunrise countdown and Japa all draw as one card (lib/widgets/cards.ts). */
export function CardWidget({ card, colors }: { card: WidgetCard; colors: WidgetPalette }) {
  const color = (name: keyof WidgetPalette) => colors[name] as ColorProp;
  const spoken = [card.title, card.subtitle, card.detail].filter(Boolean).join('. ');
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: card.url }}
      accessibilityLabel={`${card.heading}. ${spoken}`}
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: color('background'), borderRadius: 24, padding: 16, flexDirection: 'column', justifyContent: 'space-between' }}
    >
      <TextWidget text={card.heading} maxLines={1} truncate="END" style={{ fontSize: 13, fontWeight: '500', color: color('brand') }} />
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
        <TextWidget text={card.title} maxLines={3} truncate="END" style={{ fontSize: 22, fontFamily: SERIF, color: color('text') }} />
        {card.subtitle ? <TextWidget text={card.subtitle} maxLines={2} truncate="END" style={{ fontSize: 13, color: color('dim') }} /> : null}
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
        {card.bar ? <TextWidget text={card.bar} maxLines={1} style={{ fontSize: 14, color: color('brand') }} /> : null}
        {card.detail ? <TextWidget text={card.detail} maxLines={2} truncate="END" style={{ fontSize: 11, color: color('dim') }} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}
