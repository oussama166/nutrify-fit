export type ClassValue = string | number | boolean | null | undefined;

export function cn(...classes: ClassValue[]): string {
  return classes.filter((value) => typeof value === 'string' && value.trim().length > 0).join(' ');
}
