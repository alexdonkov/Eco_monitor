// ===== Страница „Сигнали“ (Миро, Седмица 3) =====
import { t } from '../i18n/i18n.js';
import { formatNumber, formatDateTime, indicatorName, escapeHtml } from './format.js';

/**
 * @param el          контейнерът
 * @param alerts      редове от getAlerts (с вградено measurement)
 * @param ctx         { locationsById, indicatorById, canAcknowledge }
 */
export function renderAlerts(el, alerts, ctx) {
  if (!alerts.length) {
    el.innerHTML = `<p class="muted center">${t('alerts.none')}</p>`;
    return;
  }
  el.innerHTML = alerts.map(a => {
    const m = a.measurement ?? {};
    const loc = ctx.locationsById[m.location_id];
    const ind = ctx.indicatorById[m.indicator_id];
    const unit = ind ? escapeHtml(ind.unit) : '';
    const d = a.details ?? {};
    const why = a.type === 'threshold'
      ? t('alerts.whyThreshold', {
          value: formatNumber(d.value), threshold: formatNumber(d.threshold), unit,
          previous: d.previous == null ? '—' : formatNumber(d.previous),
        })
      : '';
    const reviewed = a.acknowledged_at
      ? `<span class="tag ok">✓ ${t('alerts.reviewed')}</span>`
      : (ctx.canAcknowledge ? `<button class="btn small" data-ack="${a.id}">${t('alerts.markReviewed')}</button>` : '');
    return `<article class="alert-card ${a.severity}">
      <div class="alert-top">
        <div>
          <strong>${t('severity.' + a.severity)} · ${ind ? escapeHtml(indicatorName(ind)) : ''}</strong>
          <div class="muted small">${loc ? `<a href="#location-${loc.id}">${escapeHtml(loc.name)}</a>` : ''} · ${m.measured_at ? formatDateTime(m.measured_at) : ''}</div>
        </div>
        <div class="alert-value">${formatNumber(m.value)} <span class="muted small">${unit}</span></div>
      </div>
      <p class="small">${why}</p>
      <div class="alert-actions">${reviewed}</div>
    </article>`;
  }).join('');
}
