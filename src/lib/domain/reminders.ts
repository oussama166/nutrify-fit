export type ReminderKindCode = 'WATER' | 'MEAL' | 'WEIGHT' | 'WORKOUT';

export const REMINDER_KINDS: ReminderKindCode[] = [
  'WATER',
  'MEAL',
  'WEIGHT',
  'WORKOUT',
];

export const REMINDER_DEFAULTS: Record<
  ReminderKindCode,
  { label: string; timeOfDay: string; daysOfWeek: number[]; summary: string }
> = {
  WATER: {
    label: 'Rappel hydratation',
    timeOfDay: '10:30',
    daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
    summary: 'Penser à boire un verre d’eau et enregistrer sa prise.',
  },
  MEAL: {
    label: 'Journal des repas',
    timeOfDay: '19:30',
    daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
    summary: 'Compléter son journal des repas de la journée.',
  },
  WEIGHT: {
    label: 'Pesée hebdomadaire',
    timeOfDay: '07:30',
    daysOfWeek: [1, 4],
    summary: 'Enregistrer sa pesée à jeun sur NutriFit.',
  },
  WORKOUT: {
    label: 'Séance d’entraînement',
    timeOfDay: '18:00',
    daysOfWeek: [1, 3, 5],
    summary: 'Préparer et enregistrer sa séance ou son entraînement combat.',
  },
};

export interface ReminderItem {
  kind: ReminderKindCode;
  enabled: boolean;
  timeOfDay: string; // HH:MM
  daysOfWeek: number[]; // 1 (Lun) .. 7 (Dim)
  label: string;
}

const ICS_DAY_CODES: Record<number, string> = {
  1: 'MO',
  2: 'TU',
  3: 'WE',
  4: 'TH',
  5: 'FR',
  6: 'SA',
  7: 'SU',
};

export const FRENCH_WEEKDAYS: Array<{ day: number; short: string; name: string }> = [
  { day: 1, short: 'L', name: 'Lundi' },
  { day: 2, short: 'M', name: 'Mardi' },
  { day: 3, short: 'Me', name: 'Mercredi' },
  { day: 4, short: 'J', name: 'Jeudi' },
  { day: 5, short: 'V', name: 'Vendredi' },
  { day: 6, short: 'S', name: 'Samedi' },
  { day: 7, short: 'D', name: 'Dimanche' },
];

export function parseDaysOfWeek(raw: string): number[] {
  const unique = new Set<number>();
  for (const part of raw.split(',')) {
    const n = Number.parseInt(part.trim(), 10);
    if (n >= 1 && n <= 7) unique.add(n);
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function serializeDaysOfWeek(days: number[]): string {
  const clean = Array.from(
    new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))
  ).sort((a, b) => a - b);
  return clean.join(',');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(
    date.getUTCDate()
  )}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(
    date.getUTCSeconds()
  )}Z`;
}

/**
 * Génère un fichier iCalendar RFC 5545 (.ics) importable sur iPhone / macOS / Google Calendar
 * à partir des rappels activés par l'utilisateur.
 */
export function buildRemindersIcs(input: {
  reminders: ReminderItem[];
  timezone: string;
  anchorDayDate: string; // YYYY-MM-DD
  now?: Date;
}): string {
  const now = input.now ?? new Date();
  const dtStamp = formatUtcStamp(now);
  const anchorCompact = input.anchorDayDate.replace(/-/g, '');
  const safeTz = input.timezone.replace(/[^A-Za-z0-9_/+.-]/g, '') || 'Europe/Paris';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NutriFit//Rappels Personnels//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:NutriFit — Rappels',
    `X-WR-TIMEZONE:${safeTz}`,
  ];

  const activeReminders = input.reminders.filter(
    (r) => r.enabled && r.daysOfWeek.length > 0
  );

  for (const r of activeReminders) {
    const [hhRaw, mmRaw] = r.timeOfDay.split(':');
    const hh = String(Math.min(23, Math.max(0, Number(hhRaw) || 9))).padStart(
      2,
      '0'
    );
    const mm = String(Math.min(59, Math.max(0, Number(mmRaw) || 0))).padStart(
      2,
      '0'
    );
    const byDay = r.daysOfWeek
      .map((d) => ICS_DAY_CODES[d])
      .filter(Boolean)
      .join(',');

    if (!byDay) continue;

    const description = REMINDER_DEFAULTS[r.kind].summary;
    const summary = `NutriFit — ${r.label || REMINDER_DEFAULTS[r.kind].label}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:nutrifit-reminder-${r.kind.toLowerCase()}@nutrifit.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;TZID=${safeTz}:${anchorCompact}T${hh}${mm}00`,
      'DURATION:PT15M',
      `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'BEGIN:VALARM',
      'TRIGGER:PT0M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(summary)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
