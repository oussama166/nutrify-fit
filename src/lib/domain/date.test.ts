import { describe, expect, it } from 'vitest';
import {
  formatFrenchDayLabel,
  getDayDateForInstant,
  getWeekStrip,
  isValidDayDate,
  isValidTimezone,
  shiftDayDate,
} from './date';

describe('Gestion des dates calendaires & fuseaux horaires (Sprint 4)', () => {
  it('convertit un même instant UTC vers la bonne journée selon le fuseau horaire du profil', () => {
    const instant = new Date('2026-11-29T23:30:00.000Z');
    // UTC+1 (hiver Paris) -> 00h30 le 30 novembre
    expect(getDayDateForInstant(instant, 'Europe/Paris')).toBe('2026-11-30');
    // UTC-5 (hiver New York) -> 18h30 le 29 novembre
    expect(getDayDateForInstant(instant, 'America/New_York')).toBe('2026-11-29');
    // UTC+9 (Tokyo) -> 08h30 le 30 novembre
    expect(getDayDateForInstant(instant, 'Asia/Tokyo')).toBe('2026-11-30');
    // UTC pur -> 23h30 le 29 novembre
    expect(getDayDateForInstant(instant, 'UTC')).toBe('2026-11-29');
  });

  it('décale les dates calendaires proprement à travers mois, années et années bissextiles', () => {
    expect(shiftDayDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDayDate('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDayDate('2024-02-28', 1)).toBe('2024-02-29');
    expect(shiftDayDate('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('valide strictement les dates YYYY-MM-DD et les fuseaux IANA', () => {
    expect(isValidDayDate('2026-10-24')).toBe(true);
    expect(isValidDayDate('2026-02-31')).toBe(false);
    expect(isValidDayDate('2026-13-01')).toBe(false);
    expect(isValidDayDate('24-10-2026')).toBe(false);

    expect(isValidTimezone('Europe/Paris')).toBe(true);
    expect(isValidTimezone('America/New_York')).toBe(true);
    expect(isValidTimezone('Invalid/Zone')).toBe(false);
  });

  it('construit un ruban de 7 jours (Lun -> Dim) et formate les libellés français', () => {
    const strip = getWeekStrip('2026-10-24', '2026-10-24');
    expect(strip).toHaveLength(7);
    expect(strip[0].weekdayShort).toBe('Lun');
    expect(strip[6].weekdayShort).toBe('Dim');
    expect(strip.filter((d) => d.isSelected)).toHaveLength(1);
    expect(strip.find((d) => d.isSelected)?.dayDate).toBe('2026-10-24');

    expect(formatFrenchDayLabel('2026-10-24', '2026-10-24')).toBe(
      'Aujourd’hui, 24 octobre'
    );
    expect(formatFrenchDayLabel('2026-10-23', '2026-10-24')).toBe(
      'Hier, 23 octobre'
    );
    expect(formatFrenchDayLabel('2026-10-25', '2026-10-24')).toBe(
      'Demain, 25 octobre'
    );
  });
});
