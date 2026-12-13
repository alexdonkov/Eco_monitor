// ===== Страница „Сравнение“ (Етап 4) =====
import { t, getLanguage } from '../i18n/i18n.js';
import { formatNumber, indicatorName, escapeHtml } from './format.js';
import { renderCompareChart } from './charts.js';
import { alignByTime, pearson, strength } from '../algorithm/correlation.js';

/** Попълва падащите менюта за двете поредици. */
export function fillCompareForm(form, locations, indicators) {
  const locOpts = locations.map(l => `<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('');
  const indOpts = indicators.map(i => `<option value="${i.id}">${escapeHtml(indicatorName(i))} (${escapeHtml(i.unit)})</option>`).join('');
  for (const s of ['A', 'B']) {
    const keep = { loc: form['loc' + s].value, ind: form['ind' + s].value };
    form['loc' + s].innerHTML = locOpts;
    form['ind' + s].innerHTML = indOpts;
    if (keep.loc) form['loc' + s].value = keep.loc;
    if (keep.ind) form['ind' + s].value = keep.ind;
  }
}

/**
 * Рисува графиката и резултата от корелацията.
 * @param a, b  { series, indicator, location }
 */
export function renderComparison(canvasId, resultEl, a, b) {
  const aligned = alignByTime(a.series, b.series);
  const locale = getLanguage() === 'bg' ? 'bg-BG' : 'en-GB';
  const label = s => `${indicatorName(s.indicator)} · ${s.location.name}`;
  renderCompareChart(canvasId, {
    labels: aligned.times.map(x => new Date(x).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit' })),
    a: { label: label(a), unit: a.indicator.unit, values: aligned.a },
    b: { label: label(b), unit: b.indicator.unit, values: aligned.b },
  });
  const r = pearson(aligned.a, aligned.b);
  if (r == null) { resultEl.innerHTML = `<p class="muted">${t('compare.none')}</p>`; return r; }
  const s = strength(r);
  resultEl.innerHTML = `<p class="result-big">${t('compare.result', { r: formatNumber(r, 2), strength: t('compare.strength.' + s), n: aligned.a.length })}</p>
    ${s !== 'none' ? `<p>${t(r > 0 ? 'compare.positive' : 'compare.negative')}</p>` : ''}
    <p class="muted small">${t('compare.caution')}</p>`;
  return r;
}
