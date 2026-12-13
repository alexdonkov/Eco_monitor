// ===== Графики с Chart.js (отговорник: Миро, Седмица 3; Етап 4: аномалии, тенденция, сравнение, CO₂; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { t } from '../i18n/i18n.js';
import { formatNumber } from './format.js';

const charts = {};   // canvasId → инстанция на Chart, за да я обновяваме вместо да създаваме нова

/**
 * Линейна графика за една поредица.
 * @param canvasId
 * @param o.labels      надписи по оста X (час/дата)
 * @param o.values      стойностите
 * @param o.label       име на показателя
 * @param o.unit        мерна единица
 * @param o.warning     праг „внимание“ (или null)
 * @param o.danger      праг „опасно“ (или null)
 * @param o.marks       { [индекс]: 'warning' | 'danger' } — точки, отбелязани от алгоритъма
 * @param o.anomalies   Set от индекси — необичайни стойности (алгоритъм v2), лилави точки
 * @param o.trendLine   масив със стойностите на правата на тенденцията (или null)
 */
export function renderLineChart(canvasId, o) {
  const anomalies = o.anomalies ?? new Set();
  const colorOf = (sev, i) => (anomalies.has(i) ? '#7b3fb8' : sev === 'danger' ? '#b8323f' : '#f0b429');
  const marked = i => !!o.marks[i] || anomalies.has(i);
  const datasets = [{
    label: o.label,
    data: o.values,
    borderColor: '#17694a',
    backgroundColor: 'rgba(23,105,74,.08)',
    fill: true,
    borderWidth: 2,
    tension: 0.25,
    pointRadius: o.values.map((_, i) => (marked(i) ? (anomalies.has(i) ? 6 : 5) : 0)),
    pointBackgroundColor: o.values.map((_, i) => colorOf(o.marks[i], i)),
    pointBorderColor: '#fff',
  }];
  if (o.warning != null) datasets.push(thresholdLine(t('chart.warning'), o.warning, '#f0b429', o.values.length));
  if (o.danger != null) datasets.push(thresholdLine(t('chart.danger'), o.danger, '#b8323f', o.values.length));
  if (o.trendLine) datasets.push({ label: t('chart.trend'), data: o.trendLine, borderColor: '#3b5bdb', borderDash: [2, 3], borderWidth: 2, pointRadius: 0, fill: false });

  const config = {
    type: 'line',
    data: { labels: o.labels, datasets },
    options: {
      maintainAspectRatio: false,
      animation: { duration: 250 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 12 } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${formatNumber(c.parsed.y)} ${o.unit}` } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: innerWidth < 600 ? 4 : 8, maxRotation: 0 }, grid: { display: false } },
        y: { title: { display: true, text: o.unit }, grid: { color: '#eef2f0' } },
      },
    },
  };

  draw(canvasId, config);
}

/** Създава графиката или обновява съществуващата. */
function draw(canvasId, config) {
  if (charts[canvasId]) {
    charts[canvasId].data = config.data;
    charts[canvasId].options = config.options;
    charts[canvasId].update();
  } else {
    charts[canvasId] = new Chart(document.getElementById(canvasId), config);
  }
}

/**
 * Две поредици с две оси Y (страница „Сравнение“).
 * @param o { labels, a: { label, unit, values }, b: { label, unit, values } }
 */
export function renderCompareChart(canvasId, o) {
  const line = (s, color, axis) => ({ label: `${s.label} (${s.unit})`, data: s.values, yAxisID: axis, borderColor: color, borderWidth: 2, pointRadius: 0, tension: 0.25 });
  draw(canvasId, {
    type: 'line',
    data: { labels: o.labels, datasets: [line(o.a, '#17694a', 'yA'), line(o.b, '#d9480f', 'yB')] },
    options: {
      maintainAspectRatio: false, animation: { duration: 250 }, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
      scales: {
        x: { ticks: { maxTicksLimit: innerWidth < 600 ? 4 : 8, maxRotation: 0 }, grid: { display: false } },
        yA: { position: 'left', title: { display: true, text: o.a.unit }, grid: { color: '#eef2f0' } },
        yB: { position: 'right', title: { display: true, text: o.b.unit }, grid: { display: false } },
      },
    },
  });
}

/**
 * Прогноза за CO₂ (страница „Проветряване“).
 * @param o { minutes: number[], lines: [{ label, values, color, bold }], limit }
 */
export function renderCo2Chart(canvasId, o) {
  const datasets = o.lines.map(l => ({ label: l.label, data: l.values, borderColor: l.color, borderWidth: l.bold ? 3 : 1.5, pointRadius: 0, fill: false }));
  datasets.push(thresholdLine('1000 ppm', o.limit, '#b8323f', o.minutes.length));
  draw(canvasId, {
    type: 'line',
    data: { labels: o.minutes, datasets },
    options: {
      maintainAspectRatio: false, animation: { duration: 250 }, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${Math.round(c.parsed.y)} ppm` } } },
      scales: {
        x: { title: { display: true, text: t('ventilation.minutes') }, ticks: { maxTicksLimit: 10 }, grid: { display: false } },
        y: { title: { display: true, text: 'ppm' }, grid: { color: '#eef2f0' } },
      },
    },
  });
}

function thresholdLine(label, value, color, length) {
  return { label, data: Array(length).fill(value), borderColor: color, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, fill: false };
}
