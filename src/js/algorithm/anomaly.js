// ===== Собствен алгоритъм — версия 1: прагове (Алекс, Седмица 3) =====
// Версия 2 (Седмица 4) добавя откриване на аномалии с медиана и MAD
// и базова линия по час — виж docs/RESEARCH.md, т. 6.

/** Нива на тежест — подредени от най-слабо към най-силно. */
const LEVELS = ['ok', 'warning', 'danger'];

/**
 * В кое ниво е стойността според праговете на показателя.
 * Показател без прагове (напр. температура) → винаги 'ok'.
 */
export function levelOf(value, indicator) {
  const { warning_level: warn, danger_level: danger } = indicator;
  if (danger != null && value >= danger) return 'danger';
  if (warn != null && value >= warn) return 'warning';
  return 'ok';
}

/**
 * Открива ПРЕМИНАВАНИЯ на праг нагоре.
 *
 * Защо само преминавания? Ако PM2.5 е над прага 10 часа подред,
 * не искаме 10 сигнала, а един — в момента, в който стойността е станала висока.
 *
 * Вход:  series — измервания [{ id, value, measured_at }], подредени по време
 *        indicator — ред от таблицата indicators (с warning_level, danger_level)
 * Изход: [{ measurement_id, severity, value, threshold, previous }]
 *
 * Стъпки:
 *   1. За всяка стойност изчисляваме нивото: ok / warning / danger.
 *   2. Ако нивото е ПО-ВИСОКО от нивото на предходната стойност → сигнал.
 *   3. Първата стойност в поредицата се сравнява с 'ok'.
 *
 * Сложност: O(n) — едно преминаване.
 * Гранични случаи: празна поредица → []; показател без прагове → [].
 */
export function findThresholdAlerts(series, indicator) {
  const alerts = [];
  let previousLevel = 'ok';
  let previousValue = null;
  for (const m of series) {
    const level = levelOf(m.value, indicator);
    if (LEVELS.indexOf(level) > LEVELS.indexOf(previousLevel)) {
      alerts.push({
        measurement_id: m.id,
        severity: level,
        value: m.value,
        threshold: level === 'danger' ? indicator.danger_level : indicator.warning_level,
        previous: previousValue,
      });
    }
    previousLevel = level;
    previousValue = m.value;
  }
  return alerts;
}

/** Връща само индексите на преминаванията на един праг (за маркиране в графиката). */
export function thresholdCrossings(values, threshold) {
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const prev = i === 0 ? -Infinity : values[i - 1];
    if (values[i] >= threshold && prev < threshold) out.push(i);
  }
  return out;
}

/**
 * Версия 2 — Седмица 4.
 * Модифициран z-резултат спрямо базовата линия за същия час.
 */
export function detectAnomalies(values, options = {}) {
  // TODO (Седмица 4)
  return [];
}
