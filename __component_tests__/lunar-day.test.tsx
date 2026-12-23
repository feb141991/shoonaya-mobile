import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { calculatePanchang } from '@sangam/panchang-engine';

import { LunarDay } from '@/components/panchang/LunarDay';
import { lunarMonthLabel } from '@/lib/lunarMonthLabel';

// Origin 2026-12-21: the Panchang screen said "Shukla Paksha · Kartika" and "2083 Saumya" on a Margashirsha day.
// The month was the Sun's, and the year name matched neither the northern nor the southern almanac.
const delhi = (iso: string) => {
  const date = new Date(iso);
  return { date, panchang: calculatePanchang(date, 28.61, 77.2, 'Asia/Kolkata') };
};

describe('lunarMonthLabel', () => {
  it('gives one name in the bright half and both, marked, in the dark half', () => {
    expect(lunarMonthLabel(new Date('2026-12-20T06:30:00Z'))).toBe('Margashirsha');
    expect(lunarMonthLabel(new Date('2026-11-26T06:30:00Z'))).toBe('Kartika (Amanta) / Margashirsha (Purnimanta)');
  });

  it('names a leap month once and never invents a purnimanta leap name', () => {
    expect(lunarMonthLabel(new Date('2026-05-25T06:30:00Z'))).toBe('Adhika Jyeshtha');
    expect(lunarMonthLabel(new Date('2026-06-10T06:30:00Z'))).toBe('Adhika Jyeshtha (Amanta)');
    expect(lunarMonthLabel(new Date('2026-06-20T06:30:00Z'))).toBe('Jyeshtha');
  });

  it('returns null for an invalid instant instead of a name', () => {
    expect(lunarMonthLabel(new Date('nonsense'))).toBeNull();
  });
});

describe('Panchang screen lunar day view', () => {
  it('names the lunar month and the era, not the solar month or a year name', async () => {
    const { date, panchang } = delhi('2026-12-21T06:30:00Z');
    await render(<LunarDay date={date} tradition="hindu" day={panchang} />);
    expect(screen.getByText('Shukla Paksha · Margashirsha')).toBeTruthy();
    expect(screen.getByText('Somavara · Vikram Samvat 2083')).toBeTruthy();
    expect(screen.getByText(`Lunar day ${panchang.tithiIndex} of the waxing Moon`)).toBeTruthy();
    expect(screen.queryByText(/Kartika|Saumya/)).toBeNull();
  });

  it('shows a Sikh profile no month', async () => {
    const { date, panchang } = delhi('2026-12-21T06:30:00Z');
    await render(<LunarDay date={date} tradition="sikh" day={panchang} />);
    expect(screen.getByText('Shukla Paksha')).toBeTruthy();
    expect(screen.queryByText(/Margashirsha|Kartika/)).toBeNull();
  });
});
