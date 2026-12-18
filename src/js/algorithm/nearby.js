// ===== „Само заплахите близо до мен“ (Етап 4, след обратна връзка; код, генериран с ИИ) =====
// Филтрира места, сигнали и жалби по разстояние от адреса на потребителя.
import { distanceKm } from './reliability.js';

/** Валидна ли е точката (две крайни числа в допустимия обхват). */
export function isPoint(p) {
  return !!p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude)
    && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180;
}

/**
 * Оставя само елементите в радиус `radiusKm` от `home` и добавя `distanceKm` към всеки.
 * @param items     масив от каквото и да е
 * @param pointOf   функция: елемент → { latitude, longitude } (или null, ако няма място)
 * @param home      { latitude, longitude } — адресът на потребителя
 * @param radiusKm  радиус в km (> 0)
 * @returns [{ item, distanceKm }] подредени от най-близкото; без елементите без място
 * Граничен случай: без валиден дом или радиус ≤ 0 → празен масив.
 */
export function withinRadius(items, pointOf, home, radiusKm) {
  if (!isPoint(home) || !(radiusKm > 0)) return [];
  return items
    .map(item => { const p = pointOf(item); return isPoint(p) ? { item, distanceKm: distanceKm(home, p) } : null; })
    .filter(x => x && x.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
