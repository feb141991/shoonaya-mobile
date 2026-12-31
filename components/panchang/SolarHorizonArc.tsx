import { useCallback, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { PanchangData } from '@sangam/panchang-engine';

import { GlassCard } from '@/components/panchang/PanchangRow';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { COLORS, FEATURE_COLORS, FONTS, OVERLAYS, themeColor } from '@/lib/constants';
import { glossaryTextForTerm } from '@/lib/glossary';
import {
  activeWindows,
  formatClock,
  formatDuration,
  isWithin,
  solarEvents,
  type SolarDay,
  type SolarEventId,
} from '@/lib/solarDay';
import { describeSolarMoment, SOLAR_EVENT_NAMES } from '@/lib/solarDayText';
import { MINUTES_PER_DAY, sunAltitudeDeg, wrapMinutes } from '@/lib/solarGeometry';

type Props = {
  day: SolarDay;
  panchang: PanchangData;
  minutes: number;
  isDark: boolean;
  isToday: boolean;
  timezoneLabel: string;
  onChangeMinutes: (nextMinutes: number) => void;
  onResetNow: () => void;
  onOpenSolarDay?: () => void;
};

const SVG_HEIGHT = 158;
const PAD_X = 14;
const HORIZON_Y = 92;
const AMP_UP = 64;
const AMP_DOWN = 34;

const EVENT_META: Record<SolarEventId, { icon: 'sunrise' | 'sunset' | 'sun' | 'moon' | 'alert-triangle'; tone: 'auspicious' | 'caution' | 'neutral' }> = {
  brahma: { icon: 'moon', tone: 'auspicious' },
  sunrise: { icon: 'sunrise', tone: 'neutral' },
  abhijit: { icon: 'sun', tone: 'auspicious' },
  rahu: { icon: 'alert-triangle', tone: 'caution' },
  sunset: { icon: 'sunset', tone: 'neutral' },
};

function clampMinutes(value: number): number {
  return Math.max(0, Math.min(MINUTES_PER_DAY - 1, Math.round(value)));
}

/**
 * Interactive 24-hour diurnal Solar Horizon ARC synced 2-way with the Panchang
 * sky hero. Shows true solar altitude relative to the horizon alongside Brahma
 * Muhurta, Abhijit Muhurat, and Rahu Kaal windows.
 */
export function SolarHorizonArc({
  day,
  panchang,
  minutes,
  isDark,
  isToday,
  timezoneLabel,
  onChangeMinutes,
  onResetNow,
  onOpenSolarDay,
}: Props) {
  const theme = themeColor(isDark);
  const [chartWidth, setChartWidth] = useState(320);
  const [openInfo, setOpenInfo] = useState<string | null>(null);
  const layoutLeftRef = useRef(0);
  const chartWidthRef = useRef(chartWidth);
  chartWidthRef.current = chartWidth;

  const innerW = Math.max(120, chartWidth - PAD_X * 2);

  const maxPeakAlt = useMemo(() => {
    const noonAlt = Math.abs(sunAltitudeDeg(day.noonMinutes, day));
    const midnightAlt = Math.abs(sunAltitudeDeg(wrapMinutes(day.noonMinutes + 720), day));
    return Math.max(25, noonAlt, midnightAlt);
  }, [day]);

  const toX = useCallback((m: number) => PAD_X + (wrapMinutes(m) / MINUTES_PER_DAY) * innerW, [innerW]);
  const toY = useCallback(
    (m: number) => {
      const alt = sunAltitudeDeg(m, day);
      if (alt >= 0) return HORIZON_Y - (alt / maxPeakAlt) * AMP_UP;
      return HORIZON_Y + (Math.abs(alt) / maxPeakAlt) * AMP_DOWN;
    },
    [day, maxPeakAlt],
  );

  const paths = useMemo(() => {
    const pts: string[] = [];
    const fillPts: string[] = [];
    const step = 12;
    for (let m = 0; m <= MINUTES_PER_DAY; m += step) {
      const x = PAD_X + (m / MINUTES_PER_DAY) * innerW;
      const clampedM = m === MINUTES_PER_DAY ? MINUTES_PER_DAY - 0.1 : m;
      const y = toY(clampedM);
      pts.push(`${m === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      fillPts.push(`${m === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const lastX = (PAD_X + innerW).toFixed(1);
    const areaPath = `${fillPts.join(' ')} L${lastX},${HORIZON_Y} L${PAD_X},${HORIZON_Y} Z`;
    return { strokePath: pts.join(' '), areaPath };
  }, [innerW, toY]);

  const segmentPath = useCallback(
    (startMin: number, endMin: number): string[] => {
      const buildRange = (from: number, to: number) => {
        const cmds: string[] = [];
        const steps = Math.max(6, Math.ceil((to - from) / 8));
        for (let i = 0; i <= steps; i += 1) {
          const m = from + ((to - from) * i) / steps;
          cmds.push(`${i === 0 ? 'M' : 'L'}${toX(m).toFixed(1)},${toY(m).toFixed(1)}`);
        }
        return cmds.join(' ');
      };
      if (startMin <= endMin) return [buildRange(startMin, endMin)];
      return [buildRange(startMin, MINUTES_PER_DAY - 1), buildRange(0, endMin)];
    },
    [toX, toY],
  );

  const scrubFromTouchX = useCallback(
    (pageXOrLocalX: number, isLocal: boolean) => {
      const localX = isLocal ? pageXOrLocalX : pageXOrLocalX - layoutLeftRef.current;
      const ratio = Math.max(0, Math.min(1, (localX - PAD_X) / Math.max(120, chartWidthRef.current - PAD_X * 2)));
      onChangeMinutes(clampMinutes(ratio * MINUTES_PER_DAY));
    },
    [onChangeMinutes],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: (e) => scrubFromTouchX(e.nativeEvent.locationX, true),
        onPanResponderMove: (e) => scrubFromTouchX(e.nativeEvent.locationX, true),
      }),
    [scrubFromTouchX],
  );

  const cursorX = toX(minutes);
  const cursorY = toY(minutes);
  const currentAlt = sunAltitudeDeg(minutes, day);
  const moment = useMemo(() => describeSolarMoment(minutes, day), [minutes, day]);
  const activeIds = useMemo(() => new Set(activeWindows(minutes, day).map((w) => w.id)), [minutes, day]);

  const axisColor = isDark ? OVERLAYS.white[0.35] : theme.dim;
  const horizonColor = isDark ? OVERLAYS.gold[0.3] : theme.border;
  const windowStroke: Record<'brahma' | 'abhijit' | 'rahu', string> = {
    brahma: COLORS.sage,
    abhijit: theme.brand,
    rahu: isDark ? COLORS.warningDark : COLORS.warningLight,
  };

  return (
    <GlassCard isDark={isDark}>
      {/* Header Row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, lineHeight: 14, letterSpacing: 1.1, textTransform: 'uppercase', color: axisColor }}>
            Solar Horizon · 24h Arc ({timezoneLabel})
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
            <Text style={{ fontFamily: FONTS.serifBold, fontSize: 22, lineHeight: 28, color: theme.text }}>
              {formatClock(minutes)}
            </Text>
            <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 17, color: theme.dim, flexShrink: 1 }}>
              {moment.height}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <PressableSurface
            haptic="selection"
            accessibilityLabel="Reset horizon clock to now"
            onPress={onResetNow}
            style={{
              minHeight: 36,
              paddingHorizontal: 11,
              borderRadius: 10,
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: theme.brandSoft,
              borderWidth: 1,
              borderColor: theme.premiumBorder,
            }}
          >
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: theme.brandStrong }}>
              {isToday ? 'Now' : 'Noon'}
            </Text>
          </PressableSurface>
          {onOpenSolarDay ? (
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Open fullscreen 3D Solar Day"
              onPress={onOpenSolarDay}
              style={{
                minHeight: 36,
                paddingHorizontal: 10,
                borderRadius: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: isDark ? OVERLAYS.white[0.06] : theme.cardSoft,
                borderWidth: 1,
                borderColor: isDark ? OVERLAYS.white[0.12] : theme.border,
              }}
            >
              <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: theme.text }}>3D Solar</Text>
              <Feather name="chevron-right" size={13} color={theme.brandStrong} />
            </PressableSurface>
          ) : null}
        </View>
      </View>

      {/* Interactive 24h Sine Curve */}
      <View
        onLayout={(e) => {
          setChartWidth(e.nativeEvent.layout.width);
        }}
        {...panResponder.panHandlers}
        style={{
          height: SVG_HEIGHT,
          borderRadius: 14,
          overflow: 'hidden',
          backgroundColor: isDark ? OVERLAYS.black[0.3] : theme.cardSoft,
          borderWidth: 1,
          borderColor: isDark ? OVERLAYS.white[0.08] : theme.borderSoft,
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Solar arc chart at ${formatClock(minutes)}. ${moment.now}`}
        accessibilityHint="Drag horizontally to scrub through the 24-hour day, or tap a window below."
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') onChangeMinutes(wrapMinutes(minutes + 15));
          if (e.nativeEvent.actionName === 'decrement') onChangeMinutes(wrapMinutes(minutes - 15));
        }}
      >
        <Svg width={chartWidth} height={SVG_HEIGHT}>
          <Defs>
            <SvgLinearGradient id="solarDayFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.brand} stopOpacity={isDark ? 0.36 : 0.3} />
              <Stop offset="0.6" stopColor={theme.brand} stopOpacity={0.08} />
              <Stop offset="1" stopColor={theme.brand} stopOpacity={0.0} />
            </SvgLinearGradient>
          </Defs>

          {/* Subtle night band below horizon */}
          <Rect
            x={0}
            y={HORIZON_Y}
            width={chartWidth}
            height={SVG_HEIGHT - HORIZON_Y}
            fill={isDark ? OVERLAYS.black[0.26] : OVERLAYS.black[0.03]}
          />

          {/* Horizontal Horizon Line */}
          <Line
            x1={PAD_X}
            y1={HORIZON_Y}
            x2={chartWidth - PAD_X}
            y2={HORIZON_Y}
            stroke={horizonColor}
            strokeWidth={1}
            strokeDasharray="4,4"
          />

          {/* Highlighted Time Bands */}
          {day.windows.map((w) => {
            const sx = toX(w.start);
            const ex = toX(w.end);
            const bandW = w.start <= w.end ? Math.max(4, ex - sx) : 4;
            return (
              <Rect
                key={`band-${w.id}`}
                x={sx}
                y={12}
                width={bandW}
                height={HORIZON_Y - 12}
                fill={windowStroke[w.id]}
                opacity={activeIds.has(w.id) ? 0.16 : 0.08}
              />
            );
          })}

          {/* Filled curve under path */}
          <Path d={paths.areaPath} fill="url(#solarDayFill)" />

          {/* Main 24h Sine Curve */}
          <Path
            d={paths.strokePath}
            fill="none"
            stroke={isDark ? OVERLAYS.white[0.35] : OVERLAYS.black[0.2]}
            strokeWidth={2}
          />

          {/* Highlighted Muhurta Arc Segments */}
          {day.windows.map((w) =>
            segmentPath(w.start, w.end).map((d, idx) => (
              <Path
                key={`seg-${w.id}-${idx}`}
                d={d}
                fill="none"
                stroke={windowStroke[w.id]}
                strokeWidth={4}
                strokeLinecap="round"
              />
            )),
          )}

          {/* Sunrise & Sunset horizon markers */}
          {[
            { id: 'sunrise', m: day.sunrise, label: `Rise ${panchang.sunrise}` },
            { id: 'sunset', m: day.sunset, label: `Set ${panchang.sunset}` },
          ].map((pt) => {
            const px = toX(pt.m);
            return (
              <Circle
                key={pt.id}
                cx={px}
                cy={HORIZON_Y}
                r={3.5}
                fill={theme.card}
                stroke={theme.brandStrong}
                strokeWidth={1.6}
              />
            );
          })}

          {/* Active Cursor Needle & Celestial Disc */}
          <Line
            x1={cursorX}
            y1={12}
            x2={cursorX}
            y2={HORIZON_Y + AMP_DOWN + 4}
            stroke={theme.brand}
            strokeWidth={1.2}
            strokeOpacity={0.55}
          />
          <Circle
            cx={cursorX}
            cy={cursorY}
            r={11}
            fill={currentAlt >= 0 ? theme.brand : COLORS.navy}
            fillOpacity={0.24}
          />
          <Circle
            cx={cursorX}
            cy={cursorY}
            r={6}
            fill={currentAlt >= 0 ? (isDark ? COLORS.radiantGold : theme.brand) : COLORS.creamBg}
            stroke={isDark ? COLORS.darkBg : COLORS.ink}
            strokeWidth={1.5}
          />

          {/* Axis Labels */}
          {[0, 360, 720, 1080, 1439].map((tickMin) => {
            const anchor = tickMin === 0 ? 'start' : tickMin === 1439 ? 'end' : 'middle';
            const label =
              tickMin === 0 ? '12a' : tickMin === 360 ? '6a' : tickMin === 720 ? '12p' : tickMin === 1080 ? '6p' : '12a';
            return (
              <SvgText
                key={tickMin}
                x={toX(tickMin)}
                y={SVG_HEIGHT - 8}
                fill={isDark ? OVERLAYS.white[0.45] : theme.dim}
                fontSize={10}
                fontWeight="600"
                textAnchor={anchor}
              >
                {label}
              </SvgText>
            );
          })}
          <SvgText
            x={PAD_X + 2}
            y={HORIZON_Y - 5}
            fill={isDark ? OVERLAYS.white[0.35] : theme.dim}
            fontSize={9}
            fontWeight="600"
            textAnchor="start"
          >
            HORIZON
          </SvgText>
        </Svg>
      </View>

      {/* Active Moment Summary Pill */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 12, lineHeight: 17, color: activeIds.has('rahu') ? (isDark ? COLORS.warningDark : COLORS.warningLight) : theme.brandStrong, flex: 1 }}>
          {moment.now}
        </Text>
        {moment.next ? (
          <Text style={{ fontFamily: FONTS.sans, fontSize: 11, lineHeight: 16, color: theme.dim, flexShrink: 1 }}>
            {moment.next}
          </Text>
        ) : null}
      </View>

      {/* Chronological Window & Muhurta Cards */}
      <View style={{ gap: 8 }}>
        {solarEvents(day).map((ev) => {
          const win = day.windows.find((w) => w.id === ev.id);
          const name = SOLAR_EVENT_NAMES[ev.id];
          const infoText = glossaryTextForTerm(name) ?? undefined;
          const when = win ? win.label : ev.id === 'sunrise' ? panchang.sunrise : panchang.sunset;
          const meta = EVENT_META[ev.id];
          const isActive = win ? isWithin(wrapMinutes(minutes), win.start, win.end) : Math.abs(wrapMinutes(minutes) - ev.at) <= 8;
          const remaining = win && isActive ? wrapMinutes(win.end - wrapMinutes(minutes)) : null;
          const isCaution = meta.tone === 'caution';
          const isAuspicious = meta.tone === 'auspicious';
          const badgeColor = isCaution
            ? (isDark ? FEATURE_COLORS.panchang.cautionText : COLORS.warningLight)
            : isAuspicious
              ? (isDark ? COLORS.tileGreen : COLORS.sage)
              : theme.brandStrong;
          const isExpanded = openInfo === name;

          return (
            <View key={ev.id}>
              <Pressable
                onPress={() => onChangeMinutes(ev.at)}
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${when}. Tap to jump sky to this time.`}
                style={{
                  minHeight: 48,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: 14,
                  backgroundColor: isActive
                    ? (isCaution
                        ? (isDark ? FEATURE_COLORS.panchang.cautionSurface : COLORS.warningBgLight)
                        : theme.brandSoft)
                    : (isDark ? OVERLAYS.white[0.05] : theme.cardSoft),
                  borderWidth: isActive ? 1.5 : 1,
                  borderColor: isActive
                    ? (isCaution ? (isDark ? FEATURE_COLORS.panchang.cautionBorder : COLORS.warningBorderLight) : theme.brand)
                    : (isDark ? OVERLAYS.white[0.08] : theme.borderSoft),
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark ? OVERLAYS.white[0.08] : theme.card,
                  }}
                >
                  <Feather name={meta.icon} size={14} color={badgeColor} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 13, lineHeight: 18, color: theme.text, flexShrink: 1 }}>
                      {name}
                    </Text>
                    {isActive ? (
                      <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: badgeColor }}>
                        <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 9, lineHeight: 13, color: COLORS.creamBg }}>
                          {remaining !== null && remaining > 0 ? `NOW · ${formatDuration(remaining)} left` : 'NOW'}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 17, color: isCaution ? badgeColor : theme.dim }}>
                    {when}
                  </Text>
                </View>
                {infoText ? (
                  <Pressable
                    onPress={() => setOpenInfo((prev) => (prev === name ? null : name))}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`About ${name}`}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDark ? OVERLAYS.white[0.08] : theme.card,
                      borderWidth: 1,
                      borderColor: isDark ? OVERLAYS.white[0.14] : theme.border,
                    }}
                  >
                    <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: theme.brandStrong }}>i</Text>
                  </Pressable>
                ) : null}
              </Pressable>
              {infoText && isExpanded ? (
                <View
                  style={{
                    marginTop: 4,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderRadius: 12,
                    backgroundColor: isDark ? FEATURE_COLORS.panchang.periodSurface : theme.cardSoft,
                    borderWidth: 1,
                    borderColor: isDark ? OVERLAYS.white[0.12] : theme.border,
                  }}
                >
                  <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 17, color: isDark ? OVERLAYS.white[0.75] : theme.dim }}>
                    {infoText}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </GlassCard>
  );
}
