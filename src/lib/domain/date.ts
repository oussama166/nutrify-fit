/**
 * Gestion déterministe des journées nutritionnelles et fuseaux horaires (Sprint 4).
 * Toutes les dates journalières sont représentées au format calendaire ISO `YYYY-MM-DD`
 * dans le fuseau horaire du profil utilisateur (`Profile.timezone`).
 */

export const DEFAULT_TIMEZONE = 'Europe/Paris';

export const SUPPORTED_TIMEZONES: Array<{ value: string; label: string }> = [
  { value: 'Europe/Paris', label: 'Europe/Paris (CET/CEST)' },
  { value: 'Europe/Brussels', label: 'Europe/Bruxelles (CET/CEST)' },
  { value: 'Europe/Zurich', label: 'Europe/Zurich (CET/CEST)' },
  { value: 'Europe/London', label: 'Europe/Londres (GMT/BST)' },
  { value: 'Africa/Casablanca', label: 'Afrique/Casablanca (WET/WEST)' },
  { value: 'America/Montreal', label: 'Amérique/Montréal (EST/EDT)' },
  { value: 'America/New_York', label: 'Amérique/New York (EST/EDT)' },
  { value: 'America/Los_Angeles', label: 'Amérique/Los Angeles (PST/PDT)' },
  { value: 'Asia/Tokyo', label: 'Asie/Tokyo (JST)' },
  { value: 'UTC', label: 'UTC (Temps universel)' },
];

export function isValidTimezone(timezone: string): boolean {
  if (!timezone || typeof timezone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function isValidDayDate(dayDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayDate)) return false;
  const [y, m, d] = dayDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d
  );
}

/**
 * Retourne la date calendaire `YYYY-MM-DD` correspondant à un instant UTC
 * dans le fuseau horaire IANA fourni.
 */
export function getDayDateForInstant(
  instant: Date,
  timezone: string = DEFAULT_TIMEZONE
): string {
  const safeTz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(instant);
}

/**
 * Décale une date calendaire `YYYY-MM-DD` d'un nombre entier de jours
 * sans biais d'heure d'été/hiver locale.
 */
export function shiftDayDate(dayDate: string, deltaDays: number): string {
  if (!isValidDayDate(dayDate)) {
    throw new Error(`Date calendaire invalide : ${dayDate}`);
  }
  const [y, m, d] = dayDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utc.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface WeekStripDay {
  dayDate: string;
  weekdayShort: string;
  dayNumber: number;
  isSelected: boolean;
  isToday: boolean;
}

const FRENCH_WEEKDAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const FRENCH_WEEKDAYS_LONG = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
];
const FRENCH_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/**
 * Construit les 7 jours (Lun -> Dim) de la semaine contenant `selectedDayDate`.
 */
export function getWeekStrip(
  selectedDayDate: string,
  todayDayDate: string
): WeekStripDay[] {
  const [y, m, d] = selectedDayDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utc.getUTCDay(); // 0=Dim .. 6=Sam
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const days: WeekStripDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const currentDate = shiftDayDate(selectedDayDate, mondayOffset + i);
    const [cy, cm, cd] = currentDate.split('-').map(Number);
    const currentUtc = new Date(Date.UTC(cy, cm - 1, cd));
    days.push({
      dayDate: currentDate,
      weekdayShort: FRENCH_WEEKDAYS_SHORT[currentUtc.getUTCDay()],
      dayNumber: cd,
      isSelected: currentDate === selectedDayDate,
      isToday: currentDate === todayDayDate,
    });
  }
  return days;
}

export function formatFrenchDayLabel(
  dayDate: string,
  todayDayDate: string
): string {
  if (!isValidDayDate(dayDate)) return dayDate;
  const [y, m, d] = dayDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = FRENCH_WEEKDAYS_LONG[utc.getUTCDay()];
  const month = FRENCH_MONTHS[m - 1];

  if (dayDate === todayDayDate) {
    return `Aujourd’hui, ${d} ${month}`;
  }
  if (dayDate === shiftDayDate(todayDayDate, -1)) {
    return `Hier, ${d} ${month}`;
  }
  if (dayDate === shiftDayDate(todayDayDate, 1)) {
    return `Demain, ${d} ${month}`;
  }
  return `${weekday} ${d} ${month} ${y}`;
}
