// ===== Оценка на надеждността (отговорник: Алекс, Етап 4; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Отговаря на въпроса „Колко можем да вярваме на тези данни?“ — изискване от заданието.

const EARTH_RADIUS_KM = 6371;

/** Разстояние между две точки по повърхността на Земята (формула на хаверсинус), в km. */
export function distanceKm(a, b) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Най-близкото място с моделни данни (до maxKm), без самото място. */
export function nearestReference(location, candidates, maxKm = 25) {
  let best = null;
  for (const c of candidates) {
    if (c.id === location.id) continue;
    const d = distanceKm(location, c);
    if (d <= maxKm && (!best || d < best.distance)) best = { location: c, distance: d };
  }
  return best;
}

/**
 * Сравнява ръчните измервания с моделните за същия час.
 * Несъответствие = разлика повече от `factor` (2,5) пъти в коя да е посока (напр. 95 срещу 18 → ≈ 5 пъти). Моделът е решетка ~11 km, затова разлика до 2,5 пъти е нормална..
 * +1 в числителя и знаменателя — за да не делим на 0 при чист въздух.
 * @returns {{ compared, mismatches: [{ measurement, reference, ratio }] }}
 */
export function compareWithReference(manual, reference, { factor = 2.5, toleranceMin = 60, minValue = 10 } = {}) {
  const tol = toleranceMin * 60 * 1000;
  const refs = reference.map(r => ({ t: new Date(r.measured_at).getTime(), v: Number(r.value) }));
  let compared = 0;
  const mismatches = [];
  for (const m of manual) {
    const t = new Date(m.measured_at).getTime();
    let best = null;
    for (const r of refs) if (Math.abs(r.t - t) <= tol && (!best || Math.abs(r.t - t) < Math.abs(best.t - t))) best = r;
    if (!best) continue;
    compared++;
    const ratio = (Number(m.value) + 1) / (best.v + 1);
    if ((ratio > factor || ratio < 1 / factor) && Math.max(Number(m.value), best.v) >= minValue) {
      mismatches.push({ measurement: m, reference: best.v, ratio });
    }
  }
  return { compared, mismatches };
}

/**
 * Оценка 0–100 % за едно място.
 *   Моделни данни (CAMS):            75 — добри за тенденции, но ~11 km решетка
 *   Сензор в класната стая:          70 — симулация / евтин сензор
 *   Ръчни измервания:                55 + 30 × (дял потвърдени) − 60 × (дял несъответствия)
 * @returns {{ score, parts: { base, verified, mismatch } }}
 */
export function reliabilityScore({ source, verifiedShare = 0, mismatchShare = 0 }) {
  if (source === 'api') return { score: 75, parts: { base: 75, verified: 0, mismatch: 0 } };
  if (source === 'classroom_sensor') return { score: 70, parts: { base: 70, verified: 0, mismatch: 0 } };
  const parts = { base: 55, verified: Math.round(30 * verifiedShare), mismatch: -Math.round(60 * mismatchShare) };
  const score = Math.max(5, Math.min(100, parts.base + parts.verified + parts.mismatch));
  return { score, parts };
}
