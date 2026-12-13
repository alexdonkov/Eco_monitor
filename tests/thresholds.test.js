import { describe, it, expect } from 'vitest';
import { levelOf, findThresholdAlerts, applyCooldown, thresholdCrossings } from '../src/js/algorithm/anomaly.js';
import { hourly } from './helpers.js';

const PM25 = { warning_level: 15, danger_level: 25, unit: 'µg/m³' };

describe('Прагове (версия 1)', () => {
  it('T01 levelOf: под прага, на прага, над „опасно“', () => {
    expect(levelOf(14.9, PM25)).toBe('ok');
    expect(levelOf(15, PM25)).toBe('warning');
    expect(levelOf(40, PM25)).toBe('danger');
  });
  it('T02 сигнал само при ПРЕМИНАВАНЕ нагоре, не за всеки час над прага', () => {
    const s = hourly(6, i => [10, 16, 17, 18, 12, 30][i]);
    const a = findThresholdAlerts(s, PM25);
    expect(a.map(x => x.severity)).toEqual(['warning', 'danger']);
    expect(a[0].previous).toBe(10);
  });
  it('T03 скок директно от „добре“ до „опасно“ дава един сигнал danger', () => {
    const a = findThresholdAlerts(hourly(2, i => [5, 50][i]), PM25);
    expect(a).toHaveLength(1);
    expect(a[0].threshold).toBe(25);
  });
  it('T04 празна поредица → няма сигнали', () => {
    expect(findThresholdAlerts([], PM25)).toEqual([]);
  });
  it('T05 охлаждане 12 ч: два пика за 5 часа → 1 сигнал; след 13 часа → нов', () => {
    const s = hourly(20, i => [3, 4, 16].includes(i % 18) || i === 19 ? 20 : 5);
    const raw = findThresholdAlerts(s, PM25);
    const cooled = applyCooldown(raw, 12);
    expect(raw.length).toBeGreaterThan(cooled.length);
    expect(cooled).toHaveLength(2);
  });
  it('T06 thresholdCrossings намира индексите за графиката', () => {
    expect(thresholdCrossings([1, 20, 21, 3, 30], 15)).toEqual([1, 4]);
  });
});
