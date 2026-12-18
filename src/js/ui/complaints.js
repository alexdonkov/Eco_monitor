// ===== Страница „Жалби“ (Етап 4, след обратна връзка; код, генериран с ИИ) =====
import { t } from '../i18n/i18n.js';
import { escapeHtml, formatDateTime, formatNumber } from './format.js';

export const CATEGORIES = ['smoke', 'dust', 'odor', 'noise', 'waste', 'water', 'other'];
export const STATUSES = ['new', 'in_progress', 'resolved'];

/** Проверка на формата за жалба (същите граници като в базата). */
export function validateComplaint({ category, description, address, latitude, longitude }) {
  const errors = {};
  if (!CATEGORIES.includes(category)) errors.category = { key: 'errors.required' };
  const d = String(description ?? '').trim();
  if (d.length < 5 || d.length > 1000) errors.description = { key: 'errors.lengthRange', vars: { min: 5, max: 1000 } };
  if (!String(address ?? '').trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude)) errors.address = { key: 'complaints.pickAddress' };
  return errors;
}

/**
 * @param rows  [{ item: жалба, distanceKm? }]
 * @param ctx   { mine: Set(id), isAdmin, authors: { id: име } }
 */
export function renderComplaints(el, rows, ctx) {
  if (!rows.length) { el.innerHTML = `<p class="muted center">${t('complaints.none')}</p>`; return; }
  el.innerHTML = rows.map(({ item: c, distanceKm }) => {
    const admin = ctx.isAdmin ? `<div class="complaint-admin">
        <select data-status-for="${c.id}" aria-label="${t('complaints.statusLabel')}">${STATUSES.map(s => `<option value="${s}" ${s === c.status ? 'selected' : ''}>${t('complaints.status.' + s)}</option>`).join('')}</select>
        <input data-note-for="${c.id}" maxlength="500" placeholder="${t('complaints.notePlaceholder')}" value="${escapeHtml(c.admin_note ?? '')}">
        <button class="btn small" data-save-complaint="${c.id}">${t('actions.save')}</button>
        ${ctx.authors?.[c.id] ? `<span class="muted small">${t('complaints.author')}: ${escapeHtml(ctx.authors[c.id])}</span>` : ''}
      </div>` : '';
    const del = ctx.mine?.has(c.id) || ctx.isAdmin ? `<button class="btn small danger" data-delete-complaint="${c.id}">${t('actions.delete')}</button>` : '';
    return `<article class="complaint-card status-${c.status}">
      <div class="alert-top">
        <div>
          <span class="type-tag">${t('complaints.category.' + c.category)}</span>
          <span class="tag status-tag status-${c.status}">${t('complaints.status.' + c.status)}</span>
          <div class="small"><b>${escapeHtml(c.address)}</b></div>
          <div class="muted small">${formatDateTime(c.created_at)}${distanceKm != null ? ` · ${t('complaints.away', { km: formatNumber(distanceKm, 1) })}` : ''}${ctx.mine?.has(c.id) ? ` · ${t('complaints.mine')}` : ''}</div>
        </div>
      </div>
      <p class="small">${escapeHtml(c.description)}</p>
      ${c.admin_note ? `<p class="small admin-note"><b>${t('complaints.adminNote')}:</b> ${escapeHtml(c.admin_note)}</p>` : ''}
      ${admin}
      <div class="alert-actions">${del}</div>
    </article>`;
  }).join('');
}
