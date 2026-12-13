// ===== Списък с местата: търсене и подреждане (отговорник: Алекс, Седмица 3; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { t } from '../i18n/i18n.js';
import { colorFor } from './colors.js';
import { formatNumber, formatDateTime, escapeHtml } from './format.js';

/**
 * Филтрира и подрежда местата. Чиста функция → лесна за тестване.
 * @param locations  всички места
 * @param latest     { [location_id]: { value, measured_at } } — последната стойност на избрания показател
 * @param query      текст за търсене (в името и описанието, без значение главни/малки букви)
 * @param sort       'name' | 'worst' (най-високата стойност първо) | 'best' (най-ниската първо)
 */
export function filterAndSortPlaces(locations, latest, query = '', sort = 'name') {
  const q = query.trim().toLocaleLowerCase('bg');
  const found = locations.filter(l =>
    !q || l.name.toLocaleLowerCase('bg').includes(q) || (l.description ?? '').toLocaleLowerCase('bg').includes(q));
  const value = l => latest[l.id]?.value;
  return found.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'bg');
    const va = value(a), vb = value(b);
    if (va == null) return 1;                 // местата без данни винаги отиват накрая
    if (vb == null) return -1;
    return sort === 'worst' ? vb - va : va - vb;
  });
}

/** Рисува списъка под картата. */
export function renderPlaces(el, places, latest, indicator) {
  if (!places.length) {
    el.innerHTML = `<p class="muted">${t('places.none')}</p>`;
    return;
  }
  el.innerHTML = places.map(l => {
    const m = latest[l.id];
    return `<a class="place-row" href="#location-${l.id}">
      <span class="dot" style="background:${colorFor(indicator, m?.value)}"></span>
      <span class="place-name">${escapeHtml(l.name)}<small class="muted"> · ${t('location.' + l.type)}</small></span>
      <span class="place-value">${m ? `<b>${formatNumber(m.value)}</b> ${escapeHtml(indicator.unit)}` : `<span class="muted">${t('map.noData')}</span>`}</span>
      <span class="muted small place-time">${m ? formatDateTime(m.measured_at) : ''}</span>
    </a>`;
  }).join('');
}
