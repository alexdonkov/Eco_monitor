// ===== Собствен алгоритъм (отговорник: Алекс; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Версия 1 (Етап 3): преминаване на праг.
// Версия 2 (Етап 4): + охлаждане; необичайни стойности спрямо СЪЩИЯ ЧАС в предходните дни;
//                    сливане на последователните сигнали в едно събитие.
// Пълно описание и блок-схема: docs/ALGORITHM.md
import { median, mean } from './stats.js';

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;
const LEVELS = ['ok', 'warning', 'danger'];

/* =====================================================================
   ВЕРСИЯ 1 — ПРАГОВЕ
   ===================================================================== */

/** В кое ниво е стойността според праговете на показателя. */
export function levelOf(value, indicator) {
  const { warning_level: warn, danger_level: danger } = indicator;
  if (danger != null && value >= danger) return 'danger';
  if (warn != null && value >= warn) return 'warning';
  return 'ok';
}

/**
 * Открива ПРЕМИНАВАНИЯ на праг нагоре.
 * Вход:  series [{ id, value, measured_at }] подредени по време; indicator (прагове)
 * Изход: [{ measurement_id, measured_at, severity, value, threshold, previous }]
 * Сложност: O(n).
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
        measured_at: m.measured_at,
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

/**
 * „Охлаждане“: ако за същото ниво вече е имало сигнал през последните `hours` часа — пропускаме новия.
 * Така вечерният пик всеки ден дава най-много 1 сигнал за ниво, а не 2–3.
 */
export function applyCooldown(alerts, hours = 12) {
  const lastAt = {};
  return alerts.filter(a => {
    const t = new Date(a.measured_at).getTime();
    const keep = lastAt[a.severity] == null || t - lastAt[a.severity] >= hours * HOUR_MS;
    if (keep) lastAt[a.severity] = t;
    return keep;
  });
}

/** Индексите, в които стойността преминава един праг (за графиката). */
export function thresholdCrossings(values, threshold) {
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const prev = i === 0 ? -Infinity : values[i - 1];
    if (values[i] >= threshold && prev < threshold) out.push(i);
  }
  return out;
}

/* =====================================================================
   ВЕРСИЯ 2 — АНОМАЛИИ
   ===================================================================== */

/**
 * Базова линия: медианата на стойностите в СЪЩИЯ ЧАС през предходните `days` дни.
 * Пример: за 21:00 днес гледаме 21:00 вчера, онзи ден ... (до 7 дни назад).
 * Връща null, ако има по-малко от `minDays` такива стойности (граничен случай).
 */
export function baselineAt(byTime, time, days = 7, minDays = 3, toleranceMs = 30 * 60 * 1000) {
  const same = [];
  for (let d = 1; d <= days; d++) {
    const v = findNear(byTime, time - d * DAY_MS, toleranceMs);
    if (v != null) same.push(v);
  }
  return same.length >= minDays ? median(same) : null;
}

/** Стойността най-близо до момента `t` (в рамките на толеранса) — за неравномерни данни. */
function findNear(byTime, t, toleranceMs) {
  const exact = byTime.get(t);
  if (exact != null) return exact;
  for (let dt = 60 * 1000; dt <= toleranceMs; dt += 60 * 1000) {
    const a = byTime.get(t - dt) ?? byTime.get(t + dt);
    if (a != null) return a;
  }
  return null;
}

/**
 * Открива необичайно високи стойности.
 *
 * Стъпки:
 *  1. Базова линия за всяка точка — медианата на същия час в предходните 7 дни.
 *  2. Остатък r = стойност − базова линия („с колко е над обичайното за този час“).
 *  3. За предходните `window` остатъка: медиана и MAD (медианно абсолютно отклонение).
 *  4. Модифициран z-резултат (Iglewicz & Hoaglin): z = 0,6745 · (r − медиана) / MAD.
 *  5. Аномалия, ако z > threshold И r ≥ minDiff.
 *
 * Вход:  series [{ id, value, measured_at }], подредени по време
 * Изход: [{ measurement_id, index, measured_at, value, base, diff, med, mad, z }]
 * Сложност: O(n · k log k), k = window — при фиксирано k ≈ O(n).
 * Гранични случаи: < minDays история → няма базова линия; < minWindow остатъка → не проверяваме;
 *                  MAD = 0 → средно абсолютно отклонение; и то 0 → пропускаме.
 */
export function detectAnomalies(series, options = {}) {
  const { days = 7, minDays = 3, window = 72, threshold = 5, minDiff = 0, minWindow = 24 } = options;
  const byTime = new Map(series.map(m => [new Date(m.measured_at).getTime(), Number(m.value)]));
  const residuals = series.map(m => {
    const base = baselineAt(byTime, new Date(m.measured_at).getTime(), days, minDays);
    return base == null ? null : { base, r: Number(m.value) - base };
  });

  const out = [];
  for (let i = 0; i < series.length; i++) {
    if (!residuals[i]) continue;
    const win = residuals.slice(Math.max(0, i - window), i).filter(Boolean).map(x => x.r);
    if (win.length < minWindow) continue;
    const med = median(win);
    let mad = median(win.map(r => Math.abs(r - med)));
    if (mad === 0) mad = mean(win.map(r => Math.abs(r - med)));
    if (!mad) continue;
    const { base, r } = residuals[i];
    const z = 0.6745 * (r - med) / mad;
    if (z > threshold && r >= minDiff) {
      out.push({
        measurement_id: series[i].id, index: i, measured_at: series[i].measured_at,
        value: Number(series[i].value), base, diff: r, med, mad, z,
      });
    }
  }
  return out;
}

/**
 * Слива аномалиите, които са на по-малко от `gapHours` часа една от друга, в едно СЪБИТИЕ.
 * От всяко събитие пазим най-силния час (най-голям z) + началото, края и броя часове.
 */
export function mergeEvents(anomalies, gapHours = 3) {
  const events = [];
  let ev = null;
  for (const a of anomalies) {
    const t = new Date(a.measured_at).getTime();
    if (ev && t - ev.endTime <= gapHours * HOUR_MS) {
      ev.endTime = t; ev.end = a.measured_at; ev.count++;
      if (a.z > ev.z) Object.assign(ev, a, { start: ev.start, end: ev.end, endTime: t, count: ev.count });
    } else {
      ev = { ...a, start: a.measured_at, end: a.measured_at, endTime: t, count: 1 };
      events.push(ev);
    }
  }
  return events.map(({ endTime, ...e }) => e);
}

/** Тежест на аномалия: много силна (z > 10) или над праг „опасно“ → danger, иначе warning. */
export function anomalySeverity(event, indicator) {
  if (event.z > 10) return 'danger';
  if (indicator?.danger_level != null && event.value >= indicator.danger_level) return 'danger';
  return 'warning';
}
