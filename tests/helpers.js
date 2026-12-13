// Помощни функции за тестовете: изкуствени почасови поредици.
export const H = 3600 * 1000;
export const START = Date.UTC(2026, 10, 2, 0, 0);   // понеделник, 2 ноември 2026, 00:00 UTC

/** Почасова поредица: value(i) за i = 0 … hours-1. */
export function hourly(hours, value, start = START) {
  return Array.from({ length: hours }, (_, i) => ({
    id: i + 1, value: value(i), measured_at: new Date(start + i * H).toISOString(),
  }));
}
/** Правилен „дневен цикъл“ — по-високо сутрин и вечер, като в града. */
export const daily = i => 20 + 8 * Math.sin((i % 24) / 24 * 2 * Math.PI) + (i % 5) * 0.3;
