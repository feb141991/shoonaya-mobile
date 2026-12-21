import { useMemo } from 'react';
import { Text, View } from 'react-native';
import type { PanchangData } from '@sangam/panchang-engine';
import { COLORS, FONTS, OVERLAYS } from '@/lib/constants';
import { lunarMonthLabel } from '@/lib/lunarMonthLabel';

type Props = {
  /** The instant `panchang` was calculated for, so the month and the fortnight describe the same moment. */
  date: Date;
  tradition: string;
  panchang: PanchangData;
  accent: string;
};

/** The fortnight, lunar month, weekday and year line at the top of the Panchang screen. */
export function PakshaBanner({ date, tradition, panchang, accent }: Props) {
  // Sikh months are Nanakshahi, which this does not work out, so a Sikh profile is shown no month.
  const month = useMemo(() => (tradition === 'sikh' ? null : lunarMonthLabel(date)), [date, tradition]);

  return (
    <View
      style={{
        borderRadius: 18, paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: `${accent}CC`, borderWidth: 1, borderColor: OVERLAYS.white[0.12],
      }}
    >
      <Text style={{ fontSize: 22 }}>🪔</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: COLORS.onMediaWhite, fontFamily: FONTS.sansSemiBold, fontSize: 14 }}>
          {month ? `${panchang.paksha} Paksha · ${month}` : `${panchang.paksha} Paksha`}
        </Text>
        <Text style={{ color: OVERLAYS.white[0.65], fontFamily: FONTS.sans, fontSize: 11, marginTop: 2 }}>
          {`${panchang.vara} · Vikram Samvat ${panchang.samvatYear}`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ color: OVERLAYS.white[0.85], fontSize: 12, fontFamily: FONTS.sansSemiBold }}>{panchang.sunrise}</Text>
        <Text style={{ color: OVERLAYS.white[0.45], fontFamily: FONTS.sans, fontSize: 10 }}>sunrise</Text>
      </View>
    </View>
  );
}
