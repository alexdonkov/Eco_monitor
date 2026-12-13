// ===== Тенденция — метод на най-малките квадрати (отговорник: Алекс, Етап 4; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { mean } from './stats.js';

const DAY_MS = 24 * 3600 * 1000;

/**
 * Средна стойност за всеки ден (UTC). Дневните средни премахват дневния цикъл
 * (сутрешен и вечерен пик), за да остане само дългосрочната посока.
 * Граничен случай: НЕПЪЛНИТЕ дни (по-малко от половината от обичайния брой измервания —
 * напр. днешният ден до 11:00) се пропускат, защото средното им е изкривено.
 * @returns [{ day: 0, 1, 2 …, value }]
 */
export function dailyMeans(series) {
  if (!series.length) return [];
  const first = Math.floor(new Date(series[0].measured_at).getTime() / DAY_MS);
  const groups = new Map();
  for (const m of series) {
    const day = Math.floor(new Date(m.measured_at).getTime() / DAY_MS) - first;
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(Number(m.value));
  }
  const fullDay = Math.max(...[...groups.values()].map(v => v.length));
  return [...groups.entries()]
    .filter(([, vals]) => vals.length >= fullDay / 2)
    .sort((a, b) => a[0] - b[0])
    .map(([day, vals]) => ({ day, value: mean(vals) }));
}

/**
 * Права y = a + b·x през точките (метод на най-малките квадрати).
 *   b = Σ(x − x̄)(y − ȳ) / Σ(x − x̄)²       — наклон
 *   a = ȳ − b·x̄                            — пресечна точка
 *   R² = (Σ(x − x̄)(y − ȳ))² / (Σ(x − x̄)² · Σ(y − ȳ)²)  — колко добре правата описва данните (0…1)
 * Граничен случай: < 2 точки или всички x еднакви → null.
 */
export function linearRegression(points) {
  const n = points.length;
  if (n < 2) return null;
  const xm = mean(points.map(p => p.x)), ym = mean(points.map(p => p.y));
  let sxy = 0, sxx = 0, syy = 0;
  for (const { x, y } of points) {
    sxy += (x - xm) * (y - ym);
    sxx += (x - xm) ** 2;
    syy += (y - ym) ** 2;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: ym - slope * xm, r2: syy === 0 ? 0 : (sxy * sxy) / (sxx * syy) };
}

/**
 * Тенденция на поредица от измервания.
 * @returns {{ slope, intercept, r2, changePct, direction: 'up'|'down'|'flat', days, firstDay } | null}
 *   slope — промяна за 1 ден; changePct — промяна за целия период спрямо средното.
 *   direction е 'up'/'down' само ако промяната е ≥ 10% И R² ≥ 0,3.
 * Граничен случай: < 3 дни → null.
 */
export function trend(series, { minDays = 3, minChangePct = 10, minR2 = 0.3 } = {}) {
  const days = dailyMeans(series);
  if (days.length < minDays) return null;
  const fit = linearRegression(days.map(d => ({ x: d.day, y: d.value })));
  if (!fit) return null;
  const avg = mean(days.map(d => d.value));
  const span = days.at(-1).day - days[0].day;
  const changePct = avg === 0 ? 0 : (fit.slope * span) / Math.abs(avg) * 100;
  const direction = Math.abs(changePct) >= minChangePct && fit.r2 >= minR2 ? (changePct > 0 ? 'up' : 'down') : 'flat';
  return { ...fit, changePct, direction, days: days.length };
}
