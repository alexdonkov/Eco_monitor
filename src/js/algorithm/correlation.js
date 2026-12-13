// ===== Корелация на Пиърсън (отговорник: Алекс, Етап 4; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { mean } from './stats.js';

/**
 * Съпоставя две поредици по време: пазим само часовете, в които има стойност и в двете.
 * Двете поредици са подредени по време → едно преминаване, O(n + m).
 * @returns { a: number[], b: number[], times: string[] }
 */
export function alignByTime(seriesA, seriesB, toleranceMin = 30) {
  const tol = toleranceMin * 60 * 1000;
  const bTimes = seriesB.map(m => new Date(m.measured_at).getTime());
  const out = { a: [], b: [], times: [] };
  let j = 0;
  for (const m of seriesA) {
    const t = new Date(m.measured_at).getTime();
    while (j < bTimes.length - 1 && Math.abs(bTimes[j + 1] - t) <= Math.abs(bTimes[j] - t)) j++;
    if (bTimes.length && Math.abs(bTimes[j] - t) <= tol) {
      out.a.push(Number(m.value));
      out.b.push(Number(seriesB[j].value));
      out.times.push(m.measured_at);
    }
  }
  return out;
}

/**
 * Коефициент на корелация на Пиърсън:
 *   r = Σ(a − ā)(b − b̄) / √(Σ(a − ā)² · Σ(b − b̄)²)
 * r = 1 → растат заедно; r = −1 → едното расте, другото пада; r ≈ 0 → няма линейна връзка.
 * Граничен случай: < 3 двойки или една от поредиците е константа → null.
 */
export function pearson(a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 3) return null;
  const ma = mean(a.slice(0, n)), mb = mean(b.slice(0, n));
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma, y = b[i] - mb;
    sab += x * y; saa += x * x; sbb += y * y;
  }
  if (saa === 0 || sbb === 0) return null;
  return sab / Math.sqrt(saa * sbb);
}

/** Словесна оценка на |r|: none < 0,2 ≤ weak < 0,4 ≤ moderate < 0,7 ≤ strong. */
export function strength(r) {
  if (r == null) return null;
  const a = Math.abs(r);
  return a < 0.2 ? 'none' : a < 0.4 ? 'weak' : a < 0.7 ? 'moderate' : 'strong';
}
