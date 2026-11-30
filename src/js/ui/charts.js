// ===== Графики с Chart.js (Миро, Седмица 3) =====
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
 */
export function renderLineChart(canvasId, o) {
  const colorOf = sev => (sev === 'danger' ? '#b8323f' : '#f0b429');
  const datasets = [{
    label: o.label,
    data: o.values,
    borderColor: '#17694a',
    backgroundColor: 'rgba(23,105,74,.08)',
    fill: true,
    borderWidth: 2,
    tension: 0.25,
    pointRadius: o.values.map((_, i) => (o.marks[i] ? 5 : 0)),
    pointBackgroundColor: o.values.map((_, i) => colorOf(o.marks[i])),
    pointBorderColor: '#fff',
  }];
  if (o.warning != null) datasets.push(thresholdLine(t('chart.warning'), o.warning, '#f0b429', o.values.length));
  if (o.danger != null) datasets.push(thresholdLine(t('chart.danger'), o.danger, '#b8323f', o.values.length));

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

  if (charts[canvasId]) {             // обновяваме съществуващата графика
    charts[canvasId].data = config.data;
    charts[canvasId].options = config.options;
    charts[canvasId].update();
  } else {
    charts[canvasId] = new Chart(document.getElementById(canvasId), config);
  }
}

function thresholdLine(label, value, color, length) {
  return { label, data: Array(length).fill(value), borderColor: color, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, fill: false };
}
