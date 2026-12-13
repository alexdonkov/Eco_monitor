// ===== Статистика — чисти функции, без DOM и мрежа (отговорник: Алекс; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Всички функции приемат масив от числа. Празен масив → null.

/** Средна стойност: сумата, разделена на броя. */
export function mean(values) {
  if (!values.length) return null;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

/**
 * Медиана: средният елемент на сортирания масив.
 * При четен брой — средното на двата средни.
 * Копираме масива ([...values]), за да не променим оригинала.
 */
export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Минимум и максимум с едно преминаване — O(n). */
export function minMax(values) {
  if (!values.length) return null;
  let min = values[0], max = values[0];
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

/** Обобщение за страницата на мястото. */
export function summary(values) {
  if (!values.length) return null;
  const { min, max } = minMax(values);
  return { count: values.length, min, max, mean: mean(values), median: median(values) };
}
