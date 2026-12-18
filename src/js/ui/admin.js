// ===== Административен панел (Етап 4) =====
// Показва се само на администратор. Истинската защита е в базата:
// RLS + функциите admin_list_users / set_user_role отказват на всеки друг.
import { t } from '../i18n/i18n.js';
import { formatNumber, formatDateTime, indicatorName, escapeHtml } from './format.js';

export function renderAdminCounts(el, c) {
  const tile = (key, n, href) => `<a class="tile" ${href ? `href="${href}"` : ''}><b>${formatNumber(n, 0)}</b><span>${t('admin.' + key)}</span></a>`;
  el.innerHTML = tile('users', c.users) + tile('locations', c.locations, '#map') + tile('measurements', c.measurements)
    + tile('openAlerts', c.openAlerts, '#alerts') + tile('unverified', c.unverified) + tile('complaintsNew', c.complaintsNew ?? 0, '#complaints');
}

export function renderUsers(el, users, myId) {
  el.innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>${t('admin.name')}</th><th>${t('admin.email')}</th><th>${t('admin.count')}</th><th>${t('admin.since')}</th><th>${t('admin.role')}</th></tr></thead>
    <tbody>${users.map(u => `<tr>
      <td>${escapeHtml(u.display_name)} ${u.id === myId ? `<span class="muted small">${t('admin.you')}</span>` : ''}</td>
      <td>${escapeHtml(u.email)}</td>
      <td>${u.measurements}</td>
      <td>${formatDateTime(u.created_at)}</td>
      <td><select data-role-for="${u.id}" ${u.id === myId ? 'disabled' : ''} aria-label="${t('admin.role')}">
        <option value="member" ${u.role === 'member' ? 'selected' : ''}>${t('admin.roleMember')}</option>
        <option value="leader" ${u.role === 'leader' ? 'selected' : ''}>${t('admin.roleLeader')}</option>
      </select></td></tr>`).join('')}</tbody></table></div>`;
}

export function renderThresholds(el, indicators) {
  el.innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th></th><th>${t('admin.warning')}</th><th>${t('admin.danger')}</th><th></th></tr></thead>
    <tbody>${indicators.filter(i => i.warning_level != null).map(i => `<tr data-ind="${i.id}">
      <td>${escapeHtml(indicatorName(i))} <span class="muted small">${escapeHtml(i.unit)}</span></td>
      <td><input name="warning" inputmode="decimal" value="${i.warning_level}" size="6"></td>
      <td><input name="danger" inputmode="decimal" value="${i.danger_level ?? ''}" size="6"></td>
      <td><button class="btn small" data-save-ind="${i.id}">${t('actions.save')}</button></td></tr>`).join('')}</tbody></table></div>`;
}

export function renderQueue(el, rows, ctx) {
  if (!rows.length) { el.innerHTML = `<p class="muted">${t('admin.queueNone')}</p>`; return; }
  el.innerHTML = `<div class="table-wrap"><table><tbody>${rows.map(m => {
    const ind = ctx.indicatorById[m.indicator_id], loc = ctx.locationsById[m.location_id];
    return `<tr><td><a href="#location-${m.location_id}">${escapeHtml(loc?.name ?? '')}</a></td>
      <td>${ind ? escapeHtml(indicatorName(ind)) : ''}</td>
      <td><b>${formatNumber(m.value)}</b> ${ind ? escapeHtml(ind.unit) : ''}</td>
      <td>${formatDateTime(m.measured_at)}</td><td class="muted small">${escapeHtml(m.note ?? '')}</td>
      <td class="nowrap"><button class="btn small" data-qverify="${m.id}">${t('location.verify')}</button>
        <button class="btn small danger" data-qdelete="${m.id}">${t('actions.delete')}</button></td></tr>`;
  }).join('')}</tbody></table></div>`;
}
