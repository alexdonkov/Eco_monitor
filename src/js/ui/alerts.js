// ===== Страница „Сигнали“ (отговорник: Миро, Седмица 3; Етап 4: типове и панел „Защо?“; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { t } from '../i18n/i18n.js';
import { formatNumber, formatDateTime, indicatorName, escapeHtml } from './format.js';

/** Кратко обяснение + стъпките на алгоритъма за всеки тип сигнал. */
export function explain(alert, unit) {
  const d = alert.details ?? {};
  const n = (v, digits = 1) => formatNumber(v, digits);
  if (alert.type === 'anomaly') {
    const vars = { value: n(d.value), base: n(d.base), diff: n(d.diff), med: n(d.med, 2), mad: n(d.mad, 2), z: n(d.z), hours: d.hours ?? 1, unit };
    return { short: t('alerts.whyAnomaly', vars), steps: t('alerts.stepsAnomaly', vars) };
  }
  if (alert.type === 'mismatch') {
    const vars = { value: n(d.value), reference: n(d.reference), ratio: n(d.ratio), ref: escapeHtml(d.referenceName ?? ''), unit };
    return { short: t('alerts.whyMismatch', vars), steps: t('alerts.stepsMismatch', vars) };
  }
  const vars = { value: n(d.value), threshold: n(d.threshold), previous: d.previous == null ? '—' : n(d.previous), unit };
  return { short: t('alerts.whyThreshold', vars), steps: t('alerts.stepsThreshold', vars) };
}

const SEVERITY_RANK = { danger: 2, warning: 1, info: 0 };

/**
 * Търсене и подреждане на сигналите. Чиста функция → тества се без браузър (tests/alerts-filter.test.js).
 * @param alerts  редове от getAlerts (с вградено measurement)
 * @param query   текст: място, показател (BG или EN), тип, тежест или стойност; без значение главни/малки букви
 * @param sort    'newest' | 'oldest' | 'severity' (опасните първо) | 'excess' (колко пъти над прага „внимание“) | 'place' (по място А–Я)
 * @param ctx     { locationsById, indicatorById }
 */
export function filterAndSortAlerts(alerts, query = '', sort = 'newest', ctx) {
  const q = query.trim().toLocaleLowerCase('bg');
  const time = a => new Date(a.measurement?.measured_at ?? a.created_at).getTime();
  const placeOf = a => ctx.locationsById[a.measurement?.location_id]?.name ?? '';
  const indOf = a => ctx.indicatorById[a.measurement?.indicator_id];
  const excess = a => { const ind = indOf(a); return ind?.warning_level ? Number(a.measurement?.value) / ind.warning_level : 0; };
  const haystack = a => {
    const ind = indOf(a);
    return [placeOf(a), ind?.name_bg, ind?.name_en, ind?.code, t('alerts.type.' + a.type), t('severity.' + a.severity), String(a.measurement?.value ?? '')]
      .join(' ').toLocaleLowerCase('bg');
  };
  const found = q ? alerts.filter(a => haystack(a).includes(q)) : [...alerts];
  const compare = {
    newest: (a, b) => time(b) - time(a),
    oldest: (a, b) => time(a) - time(b),
    severity: (a, b) => (SEVERITY_RANK[b.severity] ?? 0) - (SEVERITY_RANK[a.severity] ?? 0) || time(b) - time(a),
    excess: (a, b) => excess(b) - excess(a),
    place: (a, b) => placeOf(a).localeCompare(placeOf(b), 'bg') || time(b) - time(a),
  }[sort] ?? ((a, b) => time(b) - time(a));
  return found.sort(compare);
}

/**
 * @param el          контейнерът
 * @param alerts      редове от getAlerts (с вградено measurement)
 * @param ctx         { locationsById, indicatorById, canAcknowledge }
 */
export function renderAlerts(el, alerts, ctx) {
  if (!alerts.length) {
    el.innerHTML = `<p class="muted center">${t(ctx.searching ? 'alerts.noneFound' : 'alerts.none')}</p>`;
    return;
  }
  el.innerHTML = alerts.map(a => {
    const m = a.measurement ?? {};
    const loc = ctx.locationsById[m.location_id];
    const ind = ctx.indicatorById[m.indicator_id];
    const unit = ind ? escapeHtml(ind.unit) : '';
    const why = explain(a, unit);
    const reviewed = a.acknowledged_at
      ? `<span class="tag ok">✓ ${t('alerts.reviewed')}</span>`
      : (ctx.canAcknowledge ? `<button class="btn small" data-ack="${a.id}">${t('alerts.markReviewed')}</button>` : '');
    return `<article class="alert-card ${a.severity} type-${a.type}">
      <div class="alert-top">
        <div>
          <span class="type-tag">${t('alerts.type.' + a.type)}</span>
          <strong>${t('severity.' + a.severity)} · ${ind ? escapeHtml(indicatorName(ind)) : ''}</strong>
          <div class="muted small">${loc ? `<a href="#location-${loc.id}">${escapeHtml(loc.name)}</a>` : ''} · ${m.measured_at ? formatDateTime(m.measured_at) : ''}</div>
        </div>
        <div class="alert-value">${formatNumber(m.value)} <span class="muted small">${unit}</span></div>
      </div>
      <p class="small">${why.short}</p>
      <details class="why"><summary>${t('alerts.why')}</summary><p class="small">${why.steps}</p></details>
      <div class="alert-actions">${reviewed}</div>
    </article>`;
  }).join('');
}
