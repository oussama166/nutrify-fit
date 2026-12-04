/**
 * Utilitaires d'export CSV sécurisés (RFC 4180 + protection anti-CSV-injection
 * pour Excel / LibreOffice / Apple Numbers).
 */

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);

  // Neutralise les formules Excel/Numbers (CSV Injection) sans altérer les nombres négatifs purs
  const isPureNegativeNumber = /^-\d+(\.\d+)?$/.test(text);
  if (FORMULA_PREFIX_RE.test(text) && !isPureNegativeNumber) {
    text = `'${text}`;
  }

  if (/[",\r\n;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<unknown>>
): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  // BOM UTF-8 pour ouverture propre des accents français dans Excel / Numbers
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export type ExportCsvDataset =
  | 'meals'
  | 'water'
  | 'weight'
  | 'workouts'
  | 'combat';

export const EXPORT_CSV_DATASETS: ExportCsvDataset[] = [
  'meals',
  'water',
  'weight',
  'workouts',
  'combat',
];
