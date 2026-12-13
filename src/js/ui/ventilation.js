// ===== Страница „Треньор за проветряване“ (Етап 4) =====
import { t } from '../i18n/i18n.js';
import { formatNumber } from './format.js';
import { renderCo2Chart } from './charts.js';
import { co2Model, ventilationAdvice, WINDOW_ACH } from '../algorithm/co2.js';

const COLORS = { closed: '#b8323f', tilted: '#f08c00', open: '#17694a' };

/** Чете формата, пресмята съвета и рисува прогнозата за трите положения на прозорците. */
export function renderVentilation(form, resultEl, canvasId) {
  const room = {
    people: Math.max(0, Number(form.people.value) || 0),
    volume: Math.max(10, Number(String(form.volume.value).replace(',', '.')) || 180),
    c0: Math.max(400, Number(form.co2.value) || 420),
    ach: WINDOW_ACH[form.windows.value],
  };
  const advice = ventilationAdvice(room);
  const min = v => formatNumber(v, 0);
  resultEl.innerHTML = `<p class="result-big">${t('ventilation.' + advice.status, { min: min(advice.minutesToLimit), steady: min(advice.steady) })}</p>
    <p>${t('ventilation.breakTip', { min: advice.ventilateMinutes })}</p>`;

  const minutes = Array.from({ length: 46 }, (_, i) => i);
  renderCo2Chart(canvasId, {
    minutes, limit: 1000,
    lines: Object.keys(WINDOW_ACH).map(w => {
      const m = co2Model({ ...room, ach: WINDOW_ACH[w] });
      return { label: t('ventilation.' + w), values: minutes.map(m.at), color: COLORS[w], bold: w === form.windows.value };
    }),
  });
  return advice;
}
