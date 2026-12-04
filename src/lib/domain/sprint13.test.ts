import { describe, expect, it } from 'vitest';
import { buildCsvDocument, escapeCsvCell } from './export';
import {
  buildRemindersIcs,
  parseDaysOfWeek,
  serializeDaysOfWeek,
} from './reminders';
import { parseAppleHealthPayload } from './apple-health';
import { validateServerEnv } from '@/lib/env';

describe('Sprint 13 — Export CSV, Rappels .ics, Apple Santé & durcissement Env', () => {
  it('neutralise les injections de formules CSV tout en préservant les nombres négatifs', () => {
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCsvCell('-0.8')).toBe('-0.8');
    expect(escapeCsvCell('Skyr, "Bio"')).toBe('"Skyr, ""Bio"""');

    const csv = buildCsvDocument(['nom', 'delta'], [['=HYPERLINK()', -1.2]]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=HYPERLINK()");
    expect(csv).toContain('-1.2');
  });

  it('génère un fichier calendrier iCalendar (.ics) valide pour les rappels actifs uniquement', () => {
    expect(parseDaysOfWeek('5,1,3,1,9')).toEqual([1, 3, 5]);
    expect(serializeDaysOfWeek([7, 1, 7])).toBe('1,7');

    const ics = buildRemindersIcs({
      timezone: 'Europe/Paris',
      anchorDayDate: '2026-12-04',
      now: new Date('2026-12-04T10:00:00Z'),
      reminders: [
        {
          kind: 'WATER',
          enabled: true,
          timeOfDay: '10:30',
          daysOfWeek: [1, 3, 5],
          label: 'Boire de l’eau',
        },
        {
          kind: 'WEIGHT',
          enabled: false,
          timeOfDay: '07:30',
          daysOfWeek: [1],
          label: 'Pesée',
        },
      ],
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;TZID=Europe/Paris:20261204T103000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).not.toContain('Pesée');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('parse proprement un extrait XML et JSON Apple Santé avec conversions unités et bornes', () => {
    const xml = `
      <HealthData>
        <Record type="HKQuantityTypeIdentifierBodyMass" unit="kg" value="74.6" startDate="2026-12-01 07:30:00 +0100" />
        <Record type="HKQuantityTypeIdentifierBodyMass" unit="lb" value="165.35" startDate="2026-12-02 07:30:00 +0100" />
        <Record type="HKQuantityTypeIdentifierDietaryWater" unit="mL" value="500" startDate="2026-12-01 12:15:00 +0100" />
        <Record type="HKQuantityTypeIdentifierDietaryWater" unit="L" value="0.75" startDate="2026-12-01 16:00:00 +0100" />
        <Record type="HKQuantityTypeIdentifierStepCount" unit="count" value="8200" startDate="2026-12-01 18:00:00 +0100" />
      </HealthData>
    `;

    const res = parseAppleHealthPayload(xml, 'Europe/Paris');
    expect(res.weights).toHaveLength(2);
    expect(res.weights[0].weightKg).toBe(74.6);
    expect(res.weights[1].weightKg).toBe(75);
    expect(res.waters).toHaveLength(2);
    expect(res.waters[0].amountMl).toBe(500);
    expect(res.waters[1].amountMl).toBe(750);
    expect(res.ignoredCount).toBe(1);

    const jsonRes = parseAppleHealthPayload(
      JSON.stringify({
        records: [
          {
            type: 'weight',
            value: 73.2,
            unit: 'kg',
            date: '2026-12-03T07:00:00Z',
          },
        ],
      }),
      'Europe/Paris'
    );
    expect(jsonRes.weights).toHaveLength(1);
    expect(jsonRes.weights[0].weightKg).toBe(73.2);
  });

  it('détecte toute clé API exposée sous NEXT_PUBLIC_ dans validateServerEnv', () => {
    const audit = validateServerEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'file:./dev.db',
      NEXT_PUBLIC_GEMINI_API_KEY: 'secret-leak-123',
    });
    expect(audit.ok).toBe(false);
    expect(audit.errors.some((e) => e.includes('NEXT_PUBLIC_GEMINI_API_KEY'))).toBe(
      true
    );
  });
});
