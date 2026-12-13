// ===== Страница „Място“ (отговорник: Миро; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { t } from '../i18n/i18n.js';
import { colorFor, bandFor } from './colors.js';
import { formatNumber, formatDateTime, indicatorName, escapeHtml } from './format.js';

/**
 * Заглавие и таблица с последните стойности.
 * @param loc         ред от locations
 * @param latest      последните стойности за мястото
 * @param indicators  { [id]: indicator }
 */
export function renderLocation(loc, latest, indicators) {
  document.getElementById('locationName').textContent = loc.name;
  document.getElementById('locationMeta').textContent =
    `${Number(loc.latitude).toFixed(3)}°N, ${Number(loc.longitude).toFixed(3)}°E · ${t('location.' + loc.type)}` +
    (loc.description ? ` · ${loc.description}` : '');

  const rows = latest
    .map(m => ({ m, ind: indicators[m.indicator_id] }))
    .filter(r => r.ind)
    .sort((a, b) => a.ind.id - b.ind.id)
    .map(({ m, ind }) => {
      const band = bandFor(ind, m.value);
      return `<tr>
        <td>${escapeHtml(indicatorName(ind))}</td>
        <td><span class="dot" style="background:${colorFor(ind, m.value)}"></span><b>${formatNumber(m.value)}</b> ${escapeHtml(ind.unit)}</td>
        <td>${band ? t(band.key) : '—'}</td>
        <td>${t('source.' + m.source)}${m.verified ? ' ✓' : ''}</td>
        <td class="muted">${formatDateTime(m.measured_at)}</td>
      </tr>`;
    }).join('');

  document.getElementById('locationTable').innerHTML = rows
    ? `<table class="table"><thead><tr>
         <th>${t('location.indicator')}</th><th>${t('location.value')}</th><th>${t('location.quality')}</th>
         <th>${t('location.source')}</th><th>${t('location.time')}</th></tr></thead><tbody>${rows}</tbody></table>`
    : `<p class="muted">${t('map.noData')}</p>`;
}

/** Статистика под графиката. */
export function renderStats(el, s, unit) {
  if (!s) { el.innerHTML = `<p class="muted">${t('map.noData')}</p>`; return; }
  const item = (key, v, digits = 1) => `<div class="stat"><span>${t(key)}</span><b>${formatNumber(v, digits)}</b></div>`;
  el.innerHTML = item('stats.min', s.min) + item('stats.max', s.max) + item('stats.mean', s.mean)
    + item('stats.median', s.median) + item('stats.count', s.count, 0)
    + `<div class="stat muted small">${escapeHtml(unit)}</div>`;
}

/**
 * Списък с ръчните измервания и бутони за редакция.
 * @param ctx { indicatorById, userId, isLeader }
 */
export function renderManualList(el, rows, ctx) {
  if (!rows.length) { el.innerHTML = `<p class="muted">${t('location.noManual')}</p>`; return; }
  el.innerHTML = `<table class="table"><thead><tr>
      <th>${t('location.time')}</th><th>${t('location.indicator')}</th><th>${t('location.value')}</th>
      <th>${t('add.note')}</th><th></th></tr></thead><tbody>` +
    rows.map(m => {
      const ind = ctx.indicatorById[m.indicator_id];
      const canEdit = ctx.isLeader || (ctx.userId && m.created_by === ctx.userId);
      const verify = m.verified
        ? `<span class="tag ok" title="${t('location.verified')}">✓</span>`
        : (ctx.isLeader ? `<button class="btn small" data-verify="${m.id}">${t('location.verify')}</button>` : `<span class="tag">${t('location.unverified')}</span>`);
      const edit = canEdit
        ? `<button class="btn small" data-edit="${m.id}">${t('actions.edit')}</button>
           <button class="btn small danger" data-delete="${m.id}">${t('actions.delete')}</button>` : '';
      return `<tr>
        <td class="muted">${formatDateTime(m.measured_at)}</td>
        <td>${ind ? escapeHtml(indicatorName(ind)) : ''}</td>
        <td><b>${formatNumber(m.value)}</b> ${ind ? escapeHtml(ind.unit) : ''}</td>
        <td class="small">${escapeHtml(m.note ?? '')}</td>
        <td class="actions">${verify} ${edit}</td>
      </tr>`;
    }).join('') + '</tbody></table>';
}
