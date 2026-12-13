import { describe, it, expect } from 'vitest';
import { linearRegression, dailyMeans, trend } from '../src/js/algorithm/trend.js';
import { hourly, daily } from './helpers.js';

describe('Тенденция (най-малки квадрати)', () => {
  it('T14 ръчен пример: точки (0,1) (1,3) (2,5) → y = 1 + 2x, R² = 1', () => {
    const f = linearRegression([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]);
    expect(f.slope).toBeCloseTo(2);
    expect(f.intercept).toBeCloseTo(1);
    expect(f.r2).toBeCloseTo(1);
  });
  it('T15 < 2 точки или еднакви x → null', () => {
    expect(linearRegression([{ x: 1, y: 1 }])).toBeNull();
    expect(linearRegression([{ x: 1, y: 1 }, { x: 1, y: 2 }])).toBeNull();
  });
  it('T16 непълният последен ден се пропуска', () => {
    expect(dailyMeans(hourly(24 * 3 + 5, () => 1))).toHaveLength(3);
  });
  it('T17 растящо замърсяване (+1 на ден) → „up“', () => {
    const t = trend(hourly(24 * 10, i => daily(i) + Math.floor(i / 24)));
    expect(t.direction).toBe('up');
    expect(t.slope).toBeCloseTo(1, 1);
  });
  it('T18 само дневен цикъл, без промяна → „flat“', () => {
    expect(trend(hourly(24 * 10, daily)).direction).toBe('flat');
  });
  it('T19 по-малко от 3 пълни дни → null', () => {
    expect(trend(hourly(48, daily))).toBeNull();
  });
});
