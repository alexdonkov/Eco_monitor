// ===== Проверка за сигнали: свързва алгоритъма с базата (отговорник: Алекс; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Етап 3: прагове. Етап 4: + охлаждане, аномалии (събития), несъответствие с модела.
import * as api from './supabase.js';
import { findThresholdAlerts, applyCooldown, detectAnomalies, mergeEvents, anomalySeverity } from '../algorithm/anomaly.js';
import { nearestReference, compareWithReference } from '../algorithm/reliability.js';

const DAY_MS = 24 * 3600 * 1000;
const SOURCES = ['api', 'manual', 'classroom_sensor'];
const HISTORY_DAYS = 7;          // нужни са до 7 дни назад за базовата линия

/** Сигнал „праг“ → ред за таблицата alerts. */
function thresholdRow(a, indicator) {
  return {
    measurement_id: a.measurement_id, type: 'threshold', severity: a.severity, score: a.value,
    details: { value: a.value, threshold: a.threshold, previous: a.previous, unit: indicator.unit },
  };
}

/** Събитие „аномалия“ → ред за таблицата alerts. */
function anomalyRow(e, indicator) {
  return {
    measurement_id: e.measurement_id, type: 'anomaly', severity: anomalySeverity(e, indicator), score: Math.round(e.z * 10) / 10,
    details: { value: e.value, base: e.base, diff: e.diff, med: e.med, mad: e.mad, z: e.z, start: e.start, end: e.end, hours: e.count, unit: indicator.unit },
  };
}

/**
 * Проверява едно място за последните `days` дни и записва новите сигнали.
 * @param ctx { locations } — за намиране на най-близкото място с моделни данни
 * @returns { threshold, anomaly, mismatch } — брой открити
 */
export async function checkLocation(location, indicators, days = 7, ctx = {}) {
  const withThresholds = indicators.filter(i => i.warning_level != null);
  const checkFrom = Date.now() - days * DAY_MS;
  const loadFrom = new Date(checkFrom - HISTORY_DAYS * DAY_MS).toISOString();
  // По една заявка на показател: 14 дни × 24 ч × 3 показателя > 1000 реда (лимитът на Supabase)
  const rows = (await Promise.all(withThresholds.map(i => api.getLocationMeasurements(location.id, [i.id], loadFrom)))).flat();
  const recent = a => new Date(a.measured_at).getTime() >= checkFrom;

  const out = [];
  const count = { threshold: 0, anomaly: 0, mismatch: 0 };
  for (const ind of withThresholds) {
    for (const source of SOURCES) {
      const series = rows.filter(r => r.indicator_id === ind.id && r.source === source);
      if (!series.length) continue;
      // 1. Прагове + охлаждане 12 ч
      const thr = applyCooldown(findThresholdAlerts(series, ind).filter(recent), 12);
      thr.forEach(a => out.push(thresholdRow(a, ind)));
      count.threshold += thr.length;
      // 2. Аномалии → събития (минимална разлика 40 % от прага „внимание“)
      const ev = mergeEvents(detectAnomalies(series, { minDiff: ind.warning_level * 0.4 })).filter(recent);
      ev.forEach(e => out.push(anomalyRow(e, ind)));
      count.anomaly += ev.length;
    }
  }

  // 3. Ръчни измервания срещу най-близкото място с моделни данни
  const ref = ctx.locations ? nearestReference(location, ctx.locations.filter(l => l.type === 'outdoor')) : null;
  if (ref) {
    for (const ind of withThresholds) {
      const manual = rows.filter(r => r.indicator_id === ind.id && r.source === 'manual' && recent(r));
      if (!manual.length) continue;
      const refSeries = await api.getSeries(ref.location.id, ind.id, new Date(checkFrom - DAY_MS).toISOString());
      const { mismatches } = compareWithReference(manual, refSeries.filter(r => r.source === 'api'));
      mismatches.forEach(m => out.push({
        measurement_id: m.measurement.id, type: 'mismatch', severity: 'warning', score: Math.round(m.ratio * 10) / 10,
        details: { value: Number(m.measurement.value), reference: m.reference, ratio: m.ratio, referenceName: ref.location.name, unit: ind.unit },
      }));
      count.mismatch += mismatches.length;
    }
  }

  await api.saveAlerts(out);
  return count;
}

/** Проверява всички места; връща общия брой по тип. */
export async function checkAll(locations, indicators, days = 7) {
  const counts = await Promise.all(locations.map(l => checkLocation(l, indicators, days, { locations })));
  return counts.reduce((s, c) => ({ threshold: s.threshold + c.threshold, anomaly: s.anomaly + c.anomaly, mismatch: s.mismatch + c.mismatch }),
    { threshold: 0, anomaly: 0, mismatch: 0 });
}

/** След ново ръчно измерване: праг спрямо предишното от същия източник. */
export async function checkNewMeasurement(measurement, indicator) {
  const prev = await api.getPrevious(measurement.location_id, measurement.indicator_id, measurement.source, measurement.measured_at);
  const series = prev ? [prev, measurement] : [measurement];
  const alerts = findThresholdAlerts(series, indicator).filter(a => a.measurement_id === measurement.id);
  await api.saveAlerts(alerts.map(a => thresholdRow(a, indicator)));
  return alerts[0] ?? null;
}
