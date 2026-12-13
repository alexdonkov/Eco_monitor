import { describe, it, expect } from 'vitest';
import { detectAnomalies, mergeEvents, anomalySeverity, baselineAt } from '../src/js/algorithm/anomaly.js';
import { hourly, daily, START, H } from './helpers.js';

describe('Аномалии (версия 2)', () => {
  it('T07 базовата линия е медианата на СЪЩИЯ час в предходните дни', () => {
    const s = hourly(24 * 4, i => (i % 24 === 21 ? [30, 32, 100][Math.floor(i / 24)] ?? 0 : 1));
    const byTime = new Map(s.map(m => [Date.parse(m.measured_at), m.value]));
    expect(baselineAt(byTime, START + (3 * 24 + 21) * H)).toBe(32);   // медиана на 30, 32, 100
  });
  it('T08 нормален дневен цикъл (вечерен пик всеки ден) → 0 аномалии', () => {
    expect(detectAnomalies(hourly(24 * 10, daily), { minDiff: 6 })).toHaveLength(0);
  });
  it('T09 открива засаден пик +40 в 13:00 на 9-ия ден', () => {
    const at = 8 * 24 + 13;
    const a = detectAnomalies(hourly(24 * 10, i => daily(i) + (i === at ? 40 : 0)), { minDiff: 6 });
    expect(a).toHaveLength(1);
    expect(a[0].index).toBe(at);
    expect(a[0].z).toBeGreaterThan(5);
  });
  it('T10 малко история (< 3 дни) → не обявява аномалия (граничен случай)', () => {
    expect(detectAnomalies(hourly(48, i => (i === 40 ? 500 : daily(i))))).toHaveLength(0);
  });
  it('T11 minDiff пречи на „аномалия“ от +2 при много гладки данни', () => {
    const s = hourly(24 * 10, i => 10 + (i % 3) * 0.01 + (i === 220 ? 2 : 0));
    expect(detectAnomalies(s, { minDiff: 6 })).toHaveLength(0);
  });
  it('T12 съседните аномални часове се сливат в 1 събитие с най-силния час', () => {
    const ev = mergeEvents([
      { measured_at: new Date(START).toISOString(), z: 6, value: 1 },
      { measured_at: new Date(START + 2 * H).toISOString(), z: 9, value: 2 },
      { measured_at: new Date(START + 10 * H).toISOString(), z: 7, value: 3 },
    ]);
    expect(ev).toHaveLength(2);
    expect(ev[0].count).toBe(2);
    expect(ev[0].z).toBe(9);
    expect(ev[0].start).toBe(new Date(START).toISOString());
  });
  it('T13 тежест: z > 10 или над „опасно“ → danger', () => {
    expect(anomalySeverity({ z: 6, value: 10 }, { danger_level: 25 })).toBe('warning');
    expect(anomalySeverity({ z: 12, value: 10 }, { danger_level: 25 })).toBe('danger');
    expect(anomalySeverity({ z: 6, value: 30 }, { danger_level: 25 })).toBe('danger');
  });
});
