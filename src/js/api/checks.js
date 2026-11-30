// ===== Проверка за сигнали: свързва алгоритъма с базата (Алекс, Седмица 3) =====
import * as api from './supabase.js';
import { findThresholdAlerts } from '../algorithm/anomaly.js';

const DAY_MS = 24 * 3600 * 1000;

/** Превръща резултата от алгоритъма в ред за таблицата alerts. */
function toAlertRow(a, indicator) {
  return {
    measurement_id: a.measurement_id,
    type: 'threshold',
    severity: a.severity,
    score: a.value,
    details: { value: a.value, threshold: a.threshold, previous: a.previous, unit: indicator.unit },
  };
}

/**
 * Проверява всички показатели с прагове за едно място за последните `days` дни
 * и записва новите сигнали. Връща броя на откритите сигнали.
 */
export async function checkLocation(locationId, indicators, days = 7) {
  const withThresholds = indicators.filter(i => i.warning_level != null || i.danger_level != null);
  const from = new Date(Date.now() - days * DAY_MS).toISOString();
  const rows = await api.getLocationMeasurements(locationId, withThresholds.map(i => i.id), from);

  // Всеки показател и всеки източник е отделна поредица: моделните данни и ръчните
  // измервания не се смесват (ръчно 30 след моделно 28 не е „преминаване на праг“).
  const alerts = [];
  for (const ind of withThresholds) {
    for (const source of ['api', 'manual', 'classroom_sensor']) {
      const series = rows.filter(r => r.indicator_id === ind.id && r.source === source);   // вече са подредени по време
      findThresholdAlerts(series, ind).forEach(a => alerts.push(toAlertRow(a, ind)));
    }
  }
  await api.saveAlerts(alerts);
  return alerts.length;
}

/** Проверява всички места. */
export async function checkAll(locations, indicators, days = 7) {
  const counts = await Promise.all(locations.map(l => checkLocation(l.id, indicators, days)));
  return counts.reduce((a, b) => a + b, 0);
}

/** След ново ръчно измерване: сравнява го с предишното и при нужда записва сигнал. */
export async function checkNewMeasurement(measurement, indicator) {
  const prev = await api.getPrevious(measurement.location_id, measurement.indicator_id, measurement.source, measurement.measured_at);
  const series = prev ? [prev, measurement] : [measurement];
  const alerts = findThresholdAlerts(series, indicator).filter(a => a.measurement_id === measurement.id);
  await api.saveAlerts(alerts.map(a => toAlertRow(a, indicator)));
  return alerts[0] ?? null;
}
