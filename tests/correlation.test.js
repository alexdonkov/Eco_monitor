import { describe, it, expect } from 'vitest';
import { pearson, alignByTime, strength } from '../src/js/algorithm/correlation.js';
import { hourly } from './helpers.js';

describe('Корелация на Пиърсън', () => {
  it('T20 права зависимост → r = 1; обратна → r = −1', () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1);
  });
  it('T21 ръчен пример: [1,2,3] и [1,3,2] → r = 0,5', () => {
    expect(pearson([1, 2, 3], [1, 3, 2])).toBeCloseTo(0.5);
  });
  it('T22 константа или < 3 двойки → null', () => {
    expect(pearson([1, 2, 3], [5, 5, 5])).toBeNull();
    expect(pearson([1, 2], [1, 2])).toBeNull();
  });
  it('T23 alignByTime пази само общите часове', () => {
    const a = hourly(5, i => i);
    const b = hourly(5, i => i * 10).filter((_, i) => i !== 2);
    const r = alignByTime(a, b);
    expect(r.a).toEqual([0, 1, 3, 4]);
    expect(r.b).toEqual([0, 10, 30, 40]);
  });
  it('T24 словесна оценка', () => {
    expect(strength(0.1)).toBe('none');
    expect(strength(-0.5)).toBe('moderate');
    expect(strength(0.9)).toBe('strong');
  });
});
